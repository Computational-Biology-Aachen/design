import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// tokens.css as it was before dark mode: its values are what light mode must keep.
const MAIN = readFileSync(
  new URL("./fixtures/tokens.main.css", import.meta.url),
  "utf8",
);
const CURRENT = readFileSync(
  new URL("../src/lib/tokens.css", import.meta.url),
  "utf8",
);

/** Splits `text` at top-level occurrences of `sep` (outside parens and quotes). */
function splitTop(text: string, sep: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let quote: string | null = null;
  let start = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quote) {
      if (ch === quote) quote = null;
    } else if (ch === '"' || ch === "'") quote = ch;
    else if (ch === "(") depth++;
    else if (ch === ")") depth--;
    else if (ch === sep && depth === 0) {
      parts.push(text.slice(start, i));
      start = i + 1;
    }
  }
  parts.push(text.slice(start));
  return parts;
}

/** Custom properties of the first `:root { … }` block. */
function rootTokens(css: string): Map<string, string> {
  const body = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const open = body.indexOf(":root {");
  let depth = 0;
  let end = open;
  for (let i = body.indexOf("{", open); i < body.length; i++) {
    if (body[i] === "{") depth++;
    if (body[i] === "}" && --depth === 0) {
      end = i;
      break;
    }
  }
  const block = body.slice(body.indexOf("{", open) + 1, end);
  const tokens = new Map<string, string>();
  for (const decl of splitTop(block, ";")) {
    const colon = decl.indexOf(":");
    const name = decl.slice(0, colon).trim();
    if (name.startsWith("--"))
      tokens.set(name, normalize(decl.slice(colon + 1)));
  }
  return tokens;
}

function normalize(value: string): string {
  return value
    .replace(/\s+/g, " ")
    .replace(/\(\s+/g, "(")
    .replace(/\s+\)/g, ")")
    .replace(/,\s*\)/g, ")")
    .trim();
}

const main = rootTokens(MAIN);
const current = rootTokens(CURRENT);

/** The token text of a single scheme: every `light-dark()` picks its branch. */
function pick(value: string, scheme: "light" | "dark"): string {
  const at = value.indexOf("light-dark(");
  if (at < 0) return value;
  const open = at + "light-dark(".length;
  let depth = 1;
  let close = open;
  while (depth > 0) {
    const ch = value[close++];
    if (ch === "(") depth++;
    if (ch === ")") depth--;
  }
  const [light, dark] = splitTop(value.slice(open, close - 1), ",");
  const branch = (scheme === "light" ? light : dark).trim();
  return pick(value.slice(0, at) + branch + value.slice(close), scheme);
}

/**
 * `value` in one scheme, with `var()`s of tokens substituted. With
 * `keepOld`, tokens that already existed before dark mode stay `var()`s, so
 * the result is comparable to the old file's own text.
 */
function project(
  value: string,
  scheme: "light" | "dark",
  keepOld = false,
): string {
  const substituted = value.replace(
    /var\((--[\w-]+)\)/g,
    (ref, name: string) => {
      const sub = current.get(name);
      if (sub === undefined || (keepOld && main.has(name))) return ref;
      return project(sub, scheme, keepOld);
    },
  );
  return pick(substituted, scheme);
}

/** `value` with every `light-dark(…)` call removed. */
function stripLightDark(value: string): string {
  const at = value.indexOf("light-dark(");
  if (at < 0) return value;
  let depth = 1;
  let close = at + "light-dark(".length;
  while (depth > 0) {
    const ch = value[close++];
    if (ch === "(") depth++;
    if (ch === ")") depth--;
  }
  return stripLightDark(value.slice(0, at) + value.slice(close));
}

const LITERAL =
  /#[0-9a-f]{3,8}\b|\b(rgba?|hsla?|hwb|lab|lch|oklab|oklch)\(|\b(white|black)\b/i;

/** Literal colours of `value`, ignoring `url()`s (data-URI icons). */
function hasLiteralColor(value: string): boolean {
  return LITERAL.test(value.replace(/url\((["']).*?\1\)/g, ""));
}

function rgb(color: string): [number, number, number] {
  const hex = color.match(/^#([0-9a-f]{6})$/i);
  if (hex) {
    const n = parseInt(hex[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  const fn = color.match(/^rgba?\(([^)]*)\)$/);
  if (!fn) throw new Error(`cannot parse colour ${color}`);
  const [r, g, b] = fn[1].split(/[\s,/]+/).map(Number);
  return [r, g, b];
}

/** WCAG 2 relative luminance. */
function luminance(color: string): number {
  const [r, g, b] = rgb(color).map((c) => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

describe("tokens.css", () => {
  it("parses the token files", () => {
    expect(main.size).toBeGreaterThan(50);
    expect(current.get("--color-bg")).toBe("light-dark(#f6f6f8, #121417)");
  });

  // Colours that are deliberately the same in both schemes.
  const SCHEME_INDEPENDENT = ["--color-media-bg", "--scrim-caption"];

  it("gives every literal colour a light and a dark value", () => {
    const outside = [...current].filter(
      ([name, value]) =>
        !SCHEME_INDEPENDENT.includes(name) &&
        hasLiteralColor(stripLightDark(value)),
    );
    expect(outside).toEqual([]);
  });

  it("keeps every token's light value from before dark mode", () => {
    const changed = [...main]
      .map(([name, value]) => ({
        name,
        before: value,
        light: normalize(project(current.get(name) ?? "", "light", true)),
      }))
      .filter(({ before, light }) => before !== light);
    expect(changed).toEqual([]);
  });

  it("defaults to light and prints light", () => {
    expect(CURRENT).toMatch(/:root\s*{[^}]*color-scheme:\s*light;/);
    expect(CURRENT).toMatch(
      /@media print\s*{\s*:root\s*{\s*color-scheme:\s*light\s*!important;\s*}\s*}/,
    );
  });

  const palette = [
    ...["--color-c1", "--color-c2", "--color-c3", "--color-c4"],
    ...Array.from({ length: 10 }, (_, i) => `--chart-${i + 1}`),
    "--chart-sim",
  ];
  const darkBg = project("var(--color-bg)", "dark");
  const darkSurface = project("var(--color-surface)", "dark");

  it.each(palette)("%s in dark mode has ≥ 3:1 contrast", (name) => {
    const dark = project(`var(${name})`, "dark");
    expect(contrast(dark, darkBg)).toBeGreaterThanOrEqual(3);
    expect(contrast(dark, darkSurface)).toBeGreaterThanOrEqual(3);
  });

  it.each(palette)("%s is lighter in dark mode", (name) => {
    const light = project(`var(${name})`, "light");
    const dark = project(`var(${name})`, "dark");
    expect(luminance(dark)).toBeGreaterThan(luminance(light));
  });
});

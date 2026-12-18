/**
 * Chart.js colours from the design tokens, re-resolved when the colour scheme
 * changes. Canvas can't read CSS variables, so every token is resolved to an
 * `rgb()` string through a probe element: reading a real `color` property
 * resolves `var()` and `light-dark()` against the probe's used colour scheme
 * (`getPropertyValue("--token")` would return the unresolved text).
 */
import type { Plugin } from "chart.js";

export interface ChartTheme {
  /** Tick, axis-title and legend text. */
  text: string;
  /** Grid lines and axis borders. */
  grid: string;
  gridFaint: string;
  /** Text drawn on the plot area, such as phase labels. */
  label: string;
  /** Default colour of reference lines and annotations ("black"). */
  ink: string;
  tooltipBg: string;
  tooltipText: string;
  /** Default series cycle, `--chart-1` … `--chart-10`. */
  series: string[];
  sim: string;
  /** `sim` at half alpha: SimChart's previous (reference) run. */
  simRef: string;
}

const SERIES = Array.from({ length: 10 }, (_, i) => `var(--chart-${i + 1})`);

const TOKENS = {
  text: "var(--chart-text)",
  grid: "var(--chart-grid)",
  gridFaint: "var(--chart-grid-faint)",
  label: "var(--chart-label)",
  ink: "var(--color-ink)",
  tooltipBg: "var(--chart-tooltip-bg)",
  tooltipText: "var(--chart-tooltip-text)",
  sim: "var(--chart-sim)",
} as const;

/** `rgb(r, g, b)` as `rgba(r, g, b, alpha)`; other colours unchanged. */
function withAlpha(color: string, alpha: number): string {
  const m = color.match(/^rgb\((\d+), (\d+), (\d+)\)$/);
  return m ? `rgba(${m[1]}, ${m[2]}, ${m[3]}, ${alpha})` : color;
}

/** Resolves CSS colours as they would be used at `el`, as `rgb()`/`rgba()`. */
export function resolveColors(el: Element, colors: string[]): string[] {
  // One hidden probe per colour, all inserted at once: a single style recalc.
  const probes = colors.map((color) => {
    const probe = document.createElement("span");
    probe.style.display = "none";
    probe.style.color = color;
    return probe;
  });
  (el.parentElement ?? document.documentElement).append(...probes);
  const resolved = probes.map((probe) => getComputedStyle(probe).color);
  for (const probe of probes) probe.remove();
  return resolved;
}

export function readChartTheme(el: Element): ChartTheme {
  const keys = Object.keys(TOKENS) as Array<keyof typeof TOKENS>;
  const values = resolveColors(el, [...keys.map((k) => TOKENS[k]), ...SERIES]);
  const tokens = Object.fromEntries(
    keys.map((k, i) => [k, values[i]]),
  ) as Record<keyof typeof TOKENS, string>;
  return {
    ...tokens,
    simRef: withAlpha(tokens.sim, 0.5),
    series: values.slice(keys.length),
  };
}

type Obj = Record<string, unknown>;

function child(parent: Obj, key: string): Obj {
  const value = parent[key];
  if (value !== null && typeof value === "object") return value as Obj;
  const created: Obj = {};
  parent[key] = created;
  return created;
}

/** Sets `obj[key]` unless the chart set its own colour there (one not from `prev`). */
function fill(obj: Obj, key: string, value: string, prev?: string): void {
  if (obj[key] === undefined || obj[key] === prev) obj[key] = value;
}

/**
 * Gives every scale, the legend and the tooltip of Chart.js `options` the
 * theme's colours, keeping colours a chart sets itself. Pass the previous
 * theme when re-theming, so its colours count as unset.
 */
export function applyChartTheme(
  options: object,
  theme: ChartTheme,
  prev?: ChartTheme,
): void {
  const o = options as Obj;
  for (const scale of Object.values(child(o, "scales"))) {
    if (scale === null || typeof scale !== "object") continue;
    const s = scale as Obj;
    fill(child(s, "ticks"), "color", theme.text, prev?.text);
    fill(child(s, "title"), "color", theme.text, prev?.text);
    fill(child(s, "grid"), "color", theme.grid, prev?.grid);
    fill(child(s, "border"), "color", theme.grid, prev?.grid);
  }
  const plugins = child(o, "plugins");
  const legend = child(plugins, "legend");
  fill(child(legend, "labels"), "color", theme.text, prev?.text);
  fill(child(legend, "title"), "color", theme.text, prev?.text);
  const tooltip = child(plugins, "tooltip");
  fill(tooltip, "backgroundColor", theme.tooltipBg, prev?.tooltipBg);
  for (const key of ["titleColor", "bodyColor", "footerColor"]) {
    fill(tooltip, key, theme.tooltipText, prev?.tooltipText);
  }
}

/**
 * Calls `onChange` whenever the used colour scheme may have changed: the OS
 * preference, entering or leaving print (which forces light), or
 * `color-scheme` set on `:root` through its `style`, `class` or `data-theme`,
 * or through `<meta name="color-scheme">`.
 */
export function watchColorScheme(onChange: () => void): () => void {
  const queries = [
    matchMedia("(prefers-color-scheme: dark)"),
    matchMedia("print"),
  ];
  for (const query of queries) query.addEventListener("change", onChange);
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["style", "class", "data-theme"],
  });
  observer.observe(document.head, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ["content"],
  });
  return () => {
    for (const query of queries) query.removeEventListener("change", onChange);
    observer.disconnect();
  };
}

/**
 * Chart.js plugin theming a chart with the design tokens: fills the colours
 * of scales, legend and tooltip before the first render (`theme`, from
 * `readChartTheme(canvas)`), and on every colour-scheme change re-resolves
 * the tokens, lets `restyle` recolour what the chart colours itself
 * (datasets, drawing plugins) and calls `chart.update()`. Stops watching
 * when the chart is destroyed.
 */
export function chartTheme(
  theme: ChartTheme,
  restyle?: (next: ChartTheme, prev: ChartTheme) => void,
): Plugin {
  let current = theme;
  let stop: (() => void) | undefined;
  return {
    id: "designTheme",
    beforeInit(chart) {
      applyChartTheme(chart.config.options ?? {}, current);
    },
    afterInit(chart) {
      stop = watchColorScheme(() => {
        const next = readChartTheme(chart.canvas);
        if (JSON.stringify(next) === JSON.stringify(current)) return;
        applyChartTheme(chart.config.options ?? {}, next, current);
        restyle?.(next, current);
        current = next;
        // No animation: a print snapshot is taken right after this.
        chart.update("none");
      });
    },
    afterDestroy() {
      stop?.();
    },
  };
}

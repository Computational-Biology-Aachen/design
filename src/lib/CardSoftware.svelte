<!--
  @component

  A tall, linked software card with a full-bleed background image (dimmed by an
  overlay) and a dark info bar at the bottom holding a title and slot content.
  See [[CardSoftwareMain]] for the headline variant.

  ### Props

  - `title: string`
    Card heading shown in the info bar.
  - `href?: string`
    Destination link. Defaults to `"/"`.
  - `img?: string`
    Background image URL. Defaults to `"/placeholder.jpg"`.
  - `children: Snippet`
    Additional info-bar content (e.g. a short description).
  - `styleVars?: { borderRadius?: string; borderTopWidth?: string; backgroundSize?: string; innerPadding?: string; fixedSize?: string }`
    Optional overrides for CSS custom properties.

  ### Example

  ```svelte
  <CardSoftware title="mxlpy" href="/software/mxlpy" img="/mxlpy.png">
    Metabolic modelling in Python.
  </CardSoftware>
  ```
-->
<script lang="ts">
  import { toStyleString } from "./utils";
  import H2 from "./H2.svelte";
  import Link from "./Link.svelte";
  import { faGithub, faGitlab } from "@fortawesome/free-brands-svg-icons";
  import { faHome, faNewspaper } from "@fortawesome/free-solid-svg-icons";
  import type { Snippet } from "svelte";
  import Fa from "svelte-fa";

  let {
    children,
    title,
    img,
    github = null,
    gitlab = null,
    href = null,
    doi = null,
    format = "full",
    color = "light",
    styleVars = {},
  }: {
    children: Snippet;
    title: string;
    img?: string | null;
    github?: string | null;
    gitlab?: string | null;
    doi?: string | null;
    href?: string | null;
    format?: "full" | "fixed";
    color?: "dark" | "light" | "primary" | "secondary";
    styleVars?: {
      borderRadius?: string;
      borderTopWidth?: string;
      backgroundSize?: string;
      innerPadding?: string;
      fixedSize?: string;
    };
  } = $props();

  let cardCssVars = $derived({
    ...(styleVars.borderRadius
      ? { "--card-software-border-radius": styleVars.borderRadius }
      : {}),
    ...(styleVars.borderTopWidth
      ? { "--card-software-border-top-width": styleVars.borderTopWidth }
      : {}),
    ...(styleVars.backgroundSize
      ? { "--card-software-background-size": styleVars.backgroundSize }
      : {}),
    ...(styleVars.innerPadding
      ? { "--card-software-inner-padding": styleVars.innerPadding }
      : {}),
    ...(styleVars.fixedSize
      ? { "--card-software-fixed-size": styleVars.fixedSize }
      : {}),
  });
</script>

<div
  class={`card ${color} ${format}`}
  style={toStyleString(cardCssVars)}
>
  <div
    class="inner"
    style:background-image={`url(${img})`}
  >
    <H2>{title}</H2>
    {@render children()}
    {#if github != null}
      <Link href={github}><Fa icon={faGithub} /> Check me out at Github</Link>
    {:else if gitlab != null}
      <Link href={gitlab}><Fa icon={faGitlab} /> Check me out at GitLab</Link>
    {/if}
    {#if href != null}
      <Link href={href}><Fa icon={faHome} />Website</Link>
    {/if}
    {#if doi != null}
      <Link href="https://doi.org/{doi}">
        <Fa icon={faNewspaper} />Publication
      </Link>
    {/if}
  </div>
</div>

<style>
  .card {
    --card-software-border-radius: var(--radius-md);
    --card-software-border-top-width: 8px;
    --card-software-background-size: 250px;
    --card-software-inner-padding: 2.5rem 2.5rem;
    --card-software-fixed-size: 26rem;
    transform: scale(1);
    transition: transform var(--transition-lift);
    box-shadow:
      0px 18px 36px -18px var(--shadow-color),
      0px 30px 45px -30px var(--shadow-color-tint);
    border-top: var(--card-software-border-top-width) var(--color-primary) solid;
    border-radius: var(--card-software-border-radius);
    padding: 0;
  }
  .card:hover {
    @media (prefers-reduced-motion: no-preference) {
      transform: scale(1.03);
    }
    box-shadow:
      0px 18px 36px -18px var(--shadow-color-strong),
      0px 30px 45px -30px var(--shadow-color-tint-strong);
  }
  .inner {
    display: flex;
    flex-direction: column;
    justify-content: space-around;
    background-position-x: 98%;
    background-position-y: 90%;

    background-size: var(--card-software-background-size);
    background-repeat: no-repeat;
    background-color: color-mix(in srgb, var(--color-bg) 75%, transparent);
    background-blend-mode: lighten;
    padding: var(--card-software-inner-padding);
    width: 100%;
    height: 100%;
  }

  .full {
    width: 100%;
  }
  .fixed {
    width: var(--card-software-fixed-size);
    height: var(--card-software-fixed-size);
  }
  .dark {
    background-color: var(--color-text);
  }
  .light {
    background-color: color-mix(
      in srgb,
      var(--color-bg),
      var(--color-surface) 10%
    );
  }
  .primary {
    background-color: var(--color-surface);
  }
  .secondary {
    background-color: var(--color-accent);
  }
</style>

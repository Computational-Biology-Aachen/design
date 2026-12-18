<!--
  @component

  A larger image tile that pairs a thumbnail with a name and short description,
  used to highlight a featured model or item. Falls back to a gradient "biotech"
  placeholder when no image is supplied.

  ### Props

  - `name: string`
    Heading shown in the label; also used in the image `alt` text.
  - `desc: string`
    Short description shown beneath the name.
  - `href: string`
    Destination the whole card links to.
  - `image?: string`
    Optional image URL; omitted shows the placeholder.
  - `styleVars?: { width?: string; height?: string; mediaHeight?: string; gap?: string }`
    Optional overrides for CSS custom properties.

  ### Example

  ```svelte
  <CardImageHighlight
    name="Calvin cycle"
    desc="Carbon fixation in C3 plants"
    href="/models/calvin"
    image="/calvin.png"
  />
  ```
-->
<script lang="ts">
  import { toStyleString } from "./utils";
  let {
    name,
    desc,
    href,
    image,
    styleVars = {},
  }: {
    name: string;
    desc: string;
    href: string;
    image?: string;
    styleVars?: {
      width?: string;
      height?: string;
      mediaHeight?: string;
      gap?: string;
    };
  } = $props();

  let cardCssVars = $derived({
    ...(styleVars.width
      ? { "--card-image-highlight-width": styleVars.width }
      : {}),
    ...(styleVars.height
      ? { "--card-image-highlight-height": styleVars.height }
      : {}),
    ...(styleVars.mediaHeight
      ? { "--card-image-highlight-media-height": styleVars.mediaHeight }
      : {}),
    ...(styleVars.gap ? { "--card-image-highlight-gap": styleVars.gap } : {}),
  });
</script>

<a
  href={href}
  class="card"
  style={toStyleString(cardCssVars)}
>
  <div class="media">
    {#if image}
      <img
        src={image}
        alt="{name} scheme"
        loading="lazy"
        decoding="async"
      />
    {:else}
      <div class="fallback">
        <span class="material-symbols-outlined">biotech</span>
      </div>
    {/if}
  </div>
  <div class="label">
    <h2>{name}</h2>
    <p>{desc}</p>
  </div>
</a>

<style>
  .card {
    --card-image-highlight-width: 19rem;
    --card-image-highlight-height: 17rem;
    --card-image-highlight-media-height: 160px;
    --card-image-highlight-gap: 1rem;
    display: flex;
    flex-direction: column;
    gap: var(--card-image-highlight-gap);
    transition:
      transform var(--transition),
      box-shadow var(--transition);
    margin: 0 auto;
    box-shadow: var(--shadow-md);
    border-radius: var(--radius-lg);
    background: var(--color-surface);
    width: min(100%, var(--card-image-highlight-width));
    height: var(--card-image-highlight-height);
    overflow: hidden;
    color: var(--color-text);
    text-decoration: none;
  }

  .card:hover {
    @media (prefers-reduced-motion: no-preference) {
      transform: translateY(-3px);
    }
    box-shadow:
      2px 5px 12px 0 var(--shadow-color-lg),
      var(--shadow-primary);
    color: var(--color-primary);
  }

  .media {
    flex-shrink: 0;
    height: var(--card-image-highlight-media-height);
    overflow: hidden;
  }

  img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: contain;
  }

  .fallback {
    --alpha: 0.8;
    display: flex;
    justify-content: center;
    align-items: center;
    transition:
      transform var(--transition),
      box-shadow var(--transition);
    background: linear-gradient(
      135deg,
      rgba(from var(--color-text) r g b / var(--alpha)) 0%,
      rgba(from var(--color-text-muted) r g b / var(--alpha)) 100%
    );
    width: 100%;
    height: 100%;
  }

  .fallback span {
    color: color-mix(in srgb, var(--color-text-inverse) 85%, transparent);
    font-size: 3rem;
  }

  .label {
    padding: 0.75rem 1rem;
    font-size: var(--text-sm);

    h2 {
      margin: 0 0 0.25rem 0;
      padding: 0;
      font-size: var(--text-sm);
    }

    p {
      margin: 0;
      padding: 0;
      line-height: 1rem;
    }
  }
</style>

<script lang="ts">
  import { beforeNavigate } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { updated } from "$app/state";
  import favicon from "#lib/assets/cpbl-favicon.svg";
  import ButtonMenu from "#lib/ButtonMenu.svelte";
  import ButtonMenuItem from "#lib/ButtonMenuItem.svelte";
  import CollapseToBurger from "#lib/CollapseToBurger.svelte";
  import Imprint from "#lib/Imprint.svelte";
  import { Navbar, NavItem } from "#lib/index.js";
  import NavGH from "#lib/NavGH.svelte";
  import "../app.css";

  let { children } = $props();

  // Inspect dark mode: tokens.css defaults :root to light, sites opt in.
  let scheme = $state<"light" | "dark" | "light dark">("light");
  $effect(() => {
    document.documentElement.style.colorScheme = scheme;
  });

  // A new deploy was detected while this tab was open: force a full reload on
  // the next navigation instead of client-side routing into a stale bundle.
  beforeNavigate(({ willUnload, to }) => {
    if (updated.current && !willUnload && to?.url) {
      location.href = to.url.href;
    }
  });
</script>

<!-- SEO -->
<svelte:head>
  <title>CPBL Design</title>
  <link
    rel="icon"
    href={favicon}
  />
</svelte:head>

<!-- <div id="page"> -->
<Navbar>
  {#snippet brand()}
    <span class="brand">CPBL Design</span>
  {/snippet}

  <CollapseToBurger collapseAt="512px">
    <NavItem href={resolve("/")}>Overview</NavItem>
    <NavItem href={resolve("/tokens")}>Tokens</NavItem>
    <ButtonMenu
      href={resolve("/components")}
      label="Components"
    >
      <ButtonMenuItem href={resolve("/components/buttons")}>
        Buttons
      </ButtonMenuItem>
      <ButtonMenuItem href={resolve("/components/cards")}>Cards</ButtonMenuItem>
      <ButtonMenuItem href={resolve("/components/data")}>Data</ButtonMenuItem>
      <ButtonMenuItem href={resolve("/components/heroes")}>
        Heroes
      </ButtonMenuItem>
      <ButtonMenuItem href={resolve("/components/inputs")}>
        Inputs
      </ButtonMenuItem>
      <ButtonMenuItem href={resolve("/components/interactive")}>
        Interactive
      </ButtonMenuItem>
      <ButtonMenuItem href={resolve("/components/layout")}>
        Layout
      </ButtonMenuItem>
      <ButtonMenuItem href={resolve("/components/media")}>Media</ButtonMenuItem>
      <ButtonMenuItem href={resolve("/components/navigation")}>
        Nav
      </ButtonMenuItem>
      <ButtonMenuItem href={resolve("/components/typography")}>
        Typography
      </ButtonMenuItem>
      <ButtonMenuItem href={resolve("/components/utilities")}>
        Utilities
      </ButtonMenuItem>
    </ButtonMenu>
  </CollapseToBurger>

  <label class="scheme">
    <span class="visually-hidden">Colour scheme</span>
    <select bind:value={scheme}>
      <option value="light">Light</option>
      <option value="dark">Dark</option>
      <option value="light dark">System</option>
    </select>
  </label>

  <NavGH href="https://github.com/Computational-Biology-Aachen/design" />
</Navbar>
{@render children()}
<Imprint github="https://github.com/Computational-Biology-Aachen/design" />

<!-- </div> -->

<style>
  .scheme select {
    border: var(--border);
    border-radius: var(--radius-md);
    background-color: var(--color-surface);
    padding: var(--space-1) var(--space-2);
    color: var(--color-text);
    font: inherit;
  }

  .visually-hidden {
    position: absolute;
    clip-path: inset(50%);
    width: 1px;
    height: 1px;
    overflow: hidden;
    white-space: nowrap;
  }

  .brand {
    color: var(--color-primary);
    font-weight: 600;
    font-size: 1rem;
  }
</style>

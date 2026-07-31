<script>
  import { onMount } from 'svelte';
  import CoverScene from './lib/CoverScene.svelte';
  import TransitionStrip from './lib/TransitionStrip.svelte';
  import VaishnaviScene from './lib/VaishnaviScene.svelte';
  import FarihaScene from './lib/FarihaScene.svelte';
  import AsiaScene from './lib/AsiaScene.svelte';
  import OrganDamageScene from './lib/OrganDamageScene.svelte';
  import AffectedScene from './lib/AffectedScene.svelte';
  import FutureScene from './lib/FutureScene.svelte';
  import { onBreakpointChange } from './lib/viewport.js';

  /**
   * `embedded` — the story is running inside the publisher's own page rather
   * than owning the document. It changes what the story is allowed to do to the
   * page around it: no full-page curtain, and no reload on rotation.
   */
  let { embedded = false, onremount } = $props();

  // The cover reveal is the first thing anyone sees, so hold it until the
  // artwork has decoded and the webfonts are in — a headline that reflows or an
  // illustration that pops in halfway through the scroll ruins the effect.
  let artReady = $state(false);
  let fontsReady = $state(false);
  let ready = $derived(artReady && fontsReady);

  /** Where the reader was, as a fraction of the story, across a re-render. */
  const RESUME_KEY = 'rising-heat:resume';

  onMount(() => {
    if (document.fonts) {
      document.fonts.ready.then(() => (fontsReady = true));
    } else {
      fontsReady = true;
    }

    // Never let a slow font CDN hold the story hostage.
    const failsafe = setTimeout(() => {
      fontsReady = true;
      artReady = true;
    }, 4000);

    /**
     * Crossing the phone breakpoint means a different set of artwork: the
     * scenes inline their SVGs and measure layer geometry out of them once, at
     * mount, so there is no honest way to swap the files underneath a running
     * timeline. Reload instead — but keep the reader's place, because rotating
     * a phone mid-story should not send them back to the top.
     *
     * This is also what makes the device toolbar in DevTools behave: without
     * it, toggling into mobile on an already-loaded page leaves the desktop
     * artwork in place and only the CSS responds.
     */
    const stopWatching = onBreakpointChange(() => {
      // Embedded, the page is not ours to reload — doing so would throw away
      // the publisher's article and anything else on it. The entry rebuilds
      // just the story in place instead, which achieves the same re-measure.
      if (embedded) {
        onremount?.();
        return;
      }

      const scrollable = document.documentElement.scrollHeight - window.innerHeight;
      sessionStorage.setItem(RESUME_KEY, scrollable > 0 ? String(window.scrollY / scrollable) : '0');
      window.location.reload();
    });

    return () => {
      clearTimeout(failsafe);
      stopWatching();
    };
  });
</script>

{#if !ready}
  <div class="curtain" class:curtain--contained={embedded} aria-hidden="true">
    <span class="curtain__sun"></span>
  </div>
{/if}

<main class="story" class:is-ready={ready}>
  <CoverScene onready={() => (artReady = true)} />

  <TransitionStrip label="Delhi NCR, India" icon="map-india.webp" />
  <VaishnaviScene />

  <TransitionStrip label="Dhaka, Bangladesh" icon="map-bangladesh.webp" />
  <FarihaScene />

  <TransitionStrip variant="note">
    Sharma and Tasnim’s experience highlights the impact heat has on people’s health. While these are
    anecdotes,
    <a
      href="https://www.ceew.in/sites/default/files/mapping-climate-risks-and-impacts-of-extreme-heatwave-disaster-in-indian-districts.pdf"
      target="_blank"
      rel="noopener noreferrer">studies</a
    > also note that heat increases health risks and makes non-communicable diseases
    such as diabetes and hypertension worse.
  </TransitionStrip>
  <AsiaScene />

  <OrganDamageScene />

  <TransitionStrip variant="heading" label="Who Is The Most Affected?" />
  <AffectedScene />

  <FutureScene />
</main>

<style>
  .story {
    opacity: 0;
    transition: opacity 0.6s ease;
  }

  .story.is-ready {
    opacity: 1;
  }

  .curtain {
    position: fixed;
    inset: 0;
    z-index: 40;
    display: grid;
    place-items: center;
    background: var(--paper);
  }

  /* Embedded, a fixed curtain would black out the publisher's whole page —
     including their masthead and anything the reader had scrolled to. Pinned
     to the top of the story instead, where the reader is when it shows. */
  .curtain--contained {
    position: absolute;
    inset: 0 0 auto 0;
    height: 100svh;
  }

  .curtain__sun {
    width: 44px;
    height: 44px;
    border-radius: 50%;
    background: var(--yellow);
    box-shadow: 0 0 0 0 rgba(232, 127, 36, 0.45);
    animation: swell 1.6s ease-in-out infinite;
  }

  @keyframes swell {
    0%,
    100% {
      transform: scale(0.72);
      box-shadow: 0 0 0 0 rgba(232, 127, 36, 0.5);
    }
    50% {
      transform: scale(1);
      box-shadow: 0 0 0 22px rgba(232, 127, 36, 0);
    }
  }
</style>

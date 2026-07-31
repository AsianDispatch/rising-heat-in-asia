<script>
  import { onMount, tick } from 'svelte';
  import { loadSvg, svgImagesReady } from './svg.js';
  import { pick } from './viewport.js';

  /**
   * The six tips. The `id` is the hit-region the illustrator named in the SVG,
   * and each badge is positioned from that region's own box — so re-arranging
   * the artwork moves the badges with it and nothing here needs touching.
   *
   * Order in this array is not the badge order: see `measure()`.
   */
  const TIPS = [
    { id: 'water-bottle', text: 'Hydration is the key.' },
    {
      id: 'avoid-direct-sun',
      text: 'Avoid stepping out during peak hours (11am to 4pm) as much as possible.'
    },
    { id: 'light-clothing', text: 'Wear light clothing (cotton-fabric).' },
    { id: 'cooling-food', text: 'Eat fresh and homemade food.' },
    {
      id: 'hydrating-drinks',
      text: 'Take enough electrolytes in the form of fresh juices and coconut water.'
    },
    {
      id: 'medical-help',
      text: 'Most importantly, don’t self-medicate. Always consult your nearest doctor.'
    }
  ];

  let markup = $state('');
  let spots = $state([]);
  let openIndex = $state(-1);
  let host;

  /** Places each badge at its hit-region's centre, as a share of the viewBox. */
  function measure() {
    const svg = host?.querySelector('svg');
    if (!svg) return;

    const [, , vbWidth, vbHeight] = (svg.getAttribute('viewBox') ?? '0 0 1 1')
      .split(/[\s,]+/)
      .map(Number);

    const placed = TIPS.map((tip) => {
      const region = svg.querySelector(`#${CSS.escape(tip.id)}`);
      if (!region) return null;
      const box = region.getBBox();
      return {
        ...tip,
        // Percentages, because the SVG scales with its container and the
        // container matches the artwork's aspect ratio — so these stay true at
        // every width without re-measuring.
        left: ((box.x + box.width / 2) / vbWidth) * 100,
        top: ((box.y + box.height / 2) / vbHeight) * 100
      };
    }).filter(Boolean);

    // Numbered by position, not by the order of the array above. The two artwork
    // files lay the tiles out differently — the portrait one is 2x3 and puts
    // light-clothing last — so numbering by array order made the badges read
    // 1,2 / 4,5 / 3,6 down the phone. Sorting by row then column keeps 1-6
    // flowing naturally in whichever layout is showing, while each number stays
    // welded to its own illustration and its own text.
    const rowHeight = vbHeight / 12; // tolerance, so a row is not split by a stray pixel
    spots = placed
      .sort((a, b) =>
        Math.abs(a.top - b.top) > rowHeight / vbHeight * 100 ? a.top - b.top : a.left - b.left
      )
      .map((spot, i) => ({
        ...spot,
        number: i + 1,
        // A bubble centred on an edge badge hangs off the side of the page —
        // and because it stays laid out while hidden, that produced a real
        // horizontal scrollbar on mobile, not just a clipped popup. Edge badges
        // therefore anchor their bubble inwards.
        align: spot.left > 65 ? 'end' : spot.left < 35 ? 'start' : 'center'
      }));

    const absent = TIPS.filter((t) => !svg.querySelector(`#${CSS.escape(t.id)}`)).map((t) => t.id);
    if (absent.length) console.warn('[tips] hit-regions not found in artwork:', absent.join(', '));
  }

  onMount(async () => {
    markup = await loadSvg(pick('cooltips.svg', 'cooltips-mobile.svg'));
    await tick();

    const svg = host.querySelector('svg');
    await svgImagesReady(svg);
    measure();

    // Only a width change moves the badges; the percentages handle the rest.
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  });
</script>

<figure class="tips" bind:this={host}>
  <div class="tips__art" aria-hidden="true">
    {@html markup}
  </div>

  {#each spots as spot, i (spot.id)}
    <!-- A real button, so the tips are reachable by keyboard and each one
         carries its full text as its accessible name. That matters more than
         usual here: the written list this graphic replaced is gone, so for a
         screen-reader user these labels *are* the content. -->
    <button
      class="tips__spot"
      class:is-open={openIndex === i}
      style="left:{spot.left}%; top:{spot.top}%"
      style:--delay="{i * 0.28}s"
      aria-label="Tip {spot.number}: {spot.text}"
      aria-expanded={openIndex === i}
      onpointerenter={() => (openIndex = i)}
      onpointerleave={() => (openIndex = -1)}
      onfocus={() => (openIndex = i)}
      onblur={() => (openIndex = -1)}
      onclick={() => (openIndex = openIndex === i ? -1 : i)}
    >
      <span class="tips__number">{spot.number}</span>
      <span class="tips__bubble tips__bubble--{spot.align}" role="presentation">{spot.text}</span>
    </button>
  {/each}
</figure>

<style>
  .tips {
    position: relative;
    margin: 30px 0 44px;
  }

  /* Matching the container to the artwork's own ratio is what lets the badges
     be positioned in plain percentages: with `meet` and equal aspect ratios the
     viewBox maps linearly onto the box, with no letterboxing to correct for. */
  .tips__art {
    aspect-ratio: 1920 / 1080;
  }

  .tips__art :global(svg) {
    width: 100%;
    height: 100%;
  }

  .tips__spot {
    position: absolute;
    transform: translate(-50%, -50%);
    width: 44px;
    height: 44px;
    padding: 0;
    border: none;
    border-radius: 50%;
    background: var(--orange);
    color: var(--cream);
    font-family: 'Roboto Serif', serif;
    font-size: 19px;
    font-weight: 600;
    line-height: 1;
    cursor: pointer;
    display: grid;
    place-items: center;
    /* Comfortably past the 24px minimum target size, since these are the only
       thing to tap on the whole graphic. */
    min-width: 44px;
    min-height: 44px;
  }

  .tips__spot::before {
    content: '';
    position: absolute;
    inset: 0;
    border-radius: 50%;
    background: var(--orange);
    /* The invitation to interact. Staggered per badge via --delay so they read
       as a set rather than pulsing in lockstep. */
    animation: tip-pulse 2.4s ease-out infinite;
    animation-delay: var(--delay);
    z-index: -1;
  }

  .tips__spot:hover,
  .tips__spot:focus-visible,
  .tips__spot.is-open {
    background: var(--dropcap);
    outline: none;
  }

  .tips__spot:focus-visible {
    box-shadow: 0 0 0 3px var(--cream), 0 0 0 6px var(--dropcap);
  }

  .tips__number {
    position: relative;
  }

  @keyframes tip-pulse {
    0% {
      transform: scale(1);
      opacity: 0.55;
    }
    70%,
    100% {
      transform: scale(2.1);
      opacity: 0;
    }
  }

  .tips__bubble {
    position: absolute;
    bottom: calc(100% + 14px);
    transform: translateY(6px);
    width: max-content;
    max-width: 240px;
    padding: 12px 14px;
    background: var(--ink-on-blue);
    color: #fff;
    font-family: 'Lora', serif;
    font-size: 14px;
    font-weight: 400;
    line-height: 21px;
    text-align: left;
    border-radius: 3px;
    box-shadow: 0 14px 30px -14px rgba(20, 30, 40, 0.7);
    opacity: 0;
    visibility: hidden;
    transition: opacity 0.22s ease, transform 0.22s ease;
    pointer-events: none;
  }

  /* Anchored so the bubble always opens back into the graphic. */
  .tips__bubble--center {
    left: 50%;
    transform: translateX(-50%) translateY(6px);
  }

  .tips__bubble--start {
    left: -8px;
  }

  .tips__bubble--end {
    right: -8px;
  }

  .tips__spot:hover .tips__bubble,
  .tips__spot:focus-visible .tips__bubble,
  .tips__spot.is-open .tips__bubble {
    opacity: 1;
    visibility: visible;
    transform: translateY(0);
  }

  .tips__spot:hover .tips__bubble--center,
  .tips__spot:focus-visible .tips__bubble--center,
  .tips__spot.is-open .tips__bubble--center {
    transform: translateX(-50%) translateY(0);
  }

  @media (max-width: 767px) {
    .tips__art {
      aspect-ratio: 1080 / 1920;
    }

    .tips__spot {
      width: 40px;
      height: 40px;
      min-width: 40px;
      min-height: 40px;
      font-size: 17px;
    }

    .tips__bubble {
      max-width: min(70vw, 260px);
      font-size: 13px;
      line-height: 20px;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .tips__spot::before {
      animation: none;
      opacity: 0.35;
    }
  }
</style>

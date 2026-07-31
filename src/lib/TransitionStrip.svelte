<script>
  import { asset } from './svg.js';

  /**
   * @type {{
   *   label?: string,          // dateline text (variant "place")
   *   icon?: string,           // map stamp beside it, from public/graphics
   *   variant?: 'place' | 'heading' | 'note',
   *   children?: import('svelte').Snippet
   * }}
   */
  let { label = '', icon = '', variant = 'place', children } = $props();
</script>

<!--
  Deliberately script-free. The band has one job — sit on the seam between two
  full-bleed scenes for the whole time that seam is on screen — and the way to
  guarantee that is geometry, not animation.

  The section carries symmetric -50svh margins, so its own centre line *is* the
  seam. Centring the band in the section therefore pins it to the seam for free,
  at every scroll position, with nothing to fall out of sync. It still sweeps up
  through the viewport, because the seam does.
-->
<section class="strip">
  <div class="strip__band">
    <div class="strip__inner strip__inner--{variant}">
      {#if variant === 'place'}
        <p class="strip__dateline">
          {#if icon}
            <!-- Decorative: the dateline beside it already names the place, and
                 the stamp is drawn on the strip's own orange so it reads as part
                 of the band rather than as a separate graphic. -->
            <img class="strip__map" src={asset(icon)} alt="" />
          {/if}
          <span>{label}</span>
        </p>
      {:else if variant === 'heading'}
        <h2 class="strip__heading">{label}</h2>
      {:else}
        <div class="strip__note">{@render children?.()}</div>
      {/if}
    </div>
  </div>
</section>

<style>
  .strip {
    position: relative;
    /* Above every scene so the band passes over the artwork it sits between. */
    z-index: 3;
    height: 100svh;
    /* Net flow height of exactly zero, so the scene above and the scene below
       butt together and the seam the band covers is a single hard join rather
       than a gap. Also what makes the section's centre land on that join. */
    margin: -50svh 0;
    /* The note variant carries links, so only the band itself takes clicks. */
    pointer-events: none;
  }

  .strip__band {
    position: absolute;
    left: 0;
    right: 0;
    top: 50%;
    /* `min-height`, not `height`: --band-h is the intended thickness, but long
       copy has to be able to push the band taller rather than spill out of it.
       Centring survives because translateY(-50%) is a share of the band's own
       height. */
    min-height: var(--band-h);
    padding: 16px 0;
    background: var(--orange);
    transform: translateY(-50%);
    display: grid;
    place-items: center;
  }

  .strip__inner {
    padding: 10px 28px;
    color: var(--ink);
    text-align: center;
  }

  .strip__dateline {
    margin: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 20px;
    font-family: 'Roboto Serif', serif;
    font-optical-sizing: auto;
    font-size: 32px;
    font-weight: 600;
    line-height: 42px;
  }

  .strip__map {
    height: 165px;
    width: auto;
    flex: none;
  }

  .strip__heading {
    margin: 0;
    font-size: 32px;
    line-height: 42px;
    color: var(--ink);
  }

  .strip__note {
    max-width: 46ch;
    margin: 0 auto;
    font-family: 'Lora', serif;
    font-size: 16px;
    /* Bold: #545454 body copy on the orange band is legible at heading weight
       but thin and washed out at 400. */
    font-weight: 700;
    line-height: 28px;
    /* Links inside the note need to be clickable even though the section as a
       whole is transparent to the pointer. */
    pointer-events: auto;
  }

  .strip__note :global(a) {
    color: var(--ink);
    text-decoration-thickness: 2px;
  }

  .strip__note :global(a:hover) {
    color: var(--cream);
  }

  @media (max-width: 767px) {
    .strip__inner {
      padding: 8px 20px;
    }

    .strip__dateline,
    .strip__heading {
      font-size: 24px;
      line-height: 32px;
    }

    /* Stacked on a phone. Side by side, the stamp can only be as tall as the
       remaining width allows once the dateline has taken its share — which is
       what kept it postage-stamp small. Above the label it can be nearly twice
       the size and still leave the band room to breathe. */
    .strip__dateline {
      flex-direction: column;
      gap: 10px;
    }

    .strip__map {
      height: 140px;
    }

    .strip__note {
      font-size: 15px;
      line-height: 25px;
      max-width: none;
    }
  }
</style>

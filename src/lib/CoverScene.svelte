<script>
  import { onMount, tick } from 'svelte';
  import gsap from 'gsap';
  import { loadSvg, svgImagesReady, outermost } from './svg.js';
  import { chase, scrub, pinned, reducedMotion } from './scroll.js';
  import { pick, isMobile } from './viewport.js';

  let { onready = () => {} } = $props();

  let markup = $state('');
  let section;
  let art;
  let titleWrap;
  let outlineLayer;
  let strap;
  let cue;

  /**
   * Layers hidden on landing that emerge as the reader scrolls. Order is the
   * reveal order, not the paint order: the body silhouette warms up first, then
   * the organs surface from the core outwards, brain last.
   */
  const EMERGING = [
    'BG_Fill_Image-2',
    'Pixel_layer_Image-7',
    'Pixel_layer_Image-11',
    'Pixel_layer_Image-15',
    'Pixel_layer_Image-17',
    'Heart',
    'Heart_Outline_Image',
    'Heart_Fill_Image',
    'Lungs',
    'Lungs_Outline_Image',
    'Lungs_Fill_Image',
    'Liver',
    'Liver_Outline_Image',
    'Liver_Fill_Image',
    'Stomach',
    'Stomach_Outline_Image',
    'Stomach_Fill_Image',
    'Kidney_Fill_Image',
    'Kidney_Fill_Image-2',
    'Small_Intestine',
    'Intestine_Outline_Image',
    'Intestine_curve_Image',
    'Intestine_Fill_Image',
    'Large_Intestine',
    'Intestine_Outline_Image-3',
    'Intestine_Fill_Image-3',
    'Brain',
    'Brain_Outline_Image',
    'Brain_Fill_Image'
  ];

  const SVG_NS = 'http://www.w3.org/2000/svg';

  onMount(async () => {
    markup = await loadSvg(pick('cover.svg', 'cover-mobile.svg'));
    await tick();

    // On the portrait cover the sun sits where it belongs already, so it only
    // swells into place rather than travelling in from the left. Same beat,
    // same duration — just no horizontal journey.
    const sunTravel = isMobile() ? 0 : -190;

    /**
     * How thick the headline's orange ring grows to. Kept here rather than in a
     * media query because the animation owns this property: setting
     * `-webkit-text-stroke-width` in CSS overrode the animated
     * `var(--outline-width)` outright, which is why the phone showed a
     * full-strength outline from landing instead of drawing it in on scroll.
     * A shade thinner on mobile, where the headline is 30px rather than 45px.
     */
    const outlineTarget = isMobile() ? '1.2px' : '1.8px';

    const svg = art.querySelector('svg');
    await svgImagesReady(svg);
    onready();

    const sun = svg.querySelector('#Sun_Image');
    // Measured, not hardcoded: the sun sits in a different place in the
    // portrait artwork, and a fixed origin would have it swelling about a point
    // off in the corner. getBBox ignores the element's own transform, so this
    // stays correct after the landing state is applied below.
    const sunBox = sun.getBBox();
    const sunOrigin = `${sunBox.x + sunBox.width / 2} ${sunBox.y + sunBox.height / 2}`;

    const organs = outermost(
      EMERGING.map((id) => svg.querySelector(`#${CSS.escape(id)}`)).filter(Boolean)
    );

    // The scroll reveal and the idle pulse both drive the sun's scale, so give
    // them an element each — otherwise GSAP's overwrite logic has them fighting
    // over one transform matrix.
    const pulse = document.createElementNS(SVG_NS, 'g');
    sun.parentNode.insertBefore(pulse, sun);
    pulse.appendChild(sun);

    // Landing state: organs and sun absent, title bare.
    gsap.set(organs, { opacity: 0 });
    gsap.set(sun, { opacity: 0, x: sunTravel, scale: 0.34, transformOrigin: '50% 50%' });
    gsap.set(outlineLayer, { '--outline-width': '0px' });
    gsap.set(strap, { opacity: 0, y: 44 });

    /* ---------------------------------------------------------------- step 1
       Heat arrives and the body becomes legible.

       The sun's 6s travel sets the tempo for the whole step: the organs and the
       headline outline are timed to land on the same beat, so everything
       resolves at once as the sun settles. The timeline's total duration is
       therefore exactly 6 — progress 1 is the sun arriving, which is what lets
       the title start clearing the moment this step ends. */
    const reveal = gsap.timeline({ paused: true });

    reveal
      .to(sun, { opacity: 1, x: 0, scale: 1, duration: 6, ease: 'power2.out' }, 0)
      .to(
        organs,
        {
          opacity: 1,
          duration: 2.4,
          ease: 'sine.inOut',
          stagger: { amount: 3.2 } // 0.4 + 3.2 + 2.4 = 6
        },
        0.4
      )
      .to(outlineLayer, { '--outline-width': outlineTarget, duration: 6, ease: 'power1.inOut' }, 0)
      .to(cue, { opacity: 0, y: 18, duration: 1.4, ease: 'power1.in' }, 0);

    /* ---------------------------------------------------------------- step 2
       Title clears the stage, standfirst takes its place. */
    const handover = gsap.timeline({ paused: true });

    handover
      .to(titleWrap, { yPercent: -170, opacity: 0, duration: 5, ease: 'power2.in' }, 0)
      .to(strap, { opacity: 1, y: 0, duration: 4, ease: 'power2.out' }, 2.2);

    if (reducedMotion) {
      reveal.progress(1);
      handover.progress(1);
      return;
    }

    // Once revealed the sun keeps breathing, so the scene never feels frozen
    // while the reader pauses on the standfirst.
    gsap.to(pulse, {
      scale: 1.05,
      duration: 3.2,
      ease: 'sine.inOut',
      repeat: -1,
      yoyo: true,
      svgOrigin: sunOrigin
    });

    const stop = [
      scrub(section.querySelector('[data-step="reveal"]'), pinned(), chase(reveal)),
      scrub(section.querySelector('[data-step="handover"]'), pinned(), chase(handover))
    ];

    return () => stop.forEach((teardown) => teardown());
  });
</script>

<section class="cover" bind:this={section}>
  <div class="cover__stage">
    <div class="cover__frame">
      <div class="cover__art" bind:this={art} aria-hidden="true">
        {@html markup}
      </div>

      <div class="cover__copy">
        <div class="cover__titlewrap" bind:this={titleWrap}>
          <!-- Stroke-only clone sitting behind the real headline; growing its
               stroke width is what paints the orange outline as the heat
               builds. The second line is deliberately absent — outlining 32px
               text at this weight muddied it. -->
          <div class="cover__title cover__title--outline" bind:this={outlineLayer} aria-hidden="true">
            <span class="cover__line cover__line--lead">Rising Heat in Asia</span>
          </div>

          <h1 class="cover__title">
            <span class="cover__line cover__line--lead">Rising Heat in Asia</span>
            <span class="cover__line cover__line--sub">The Toll it Takes on Your Organs</span>
          </h1>

          <div class="cover__cue" bind:this={cue} aria-hidden="true">
            <span>Scroll</span>
            <svg viewBox="0 0 24 32" width="22" height="30" fill="none" stroke="currentColor">
              <path d="M12 2v26" stroke-width="2" stroke-linecap="round" />
              <path d="M3 20l9 9 9-9" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
          </div>
        </div>

        <p class="cover__strap" bind:this={strap}>
          As heatwaves continue to get stronger across Asia, we take a look at how this excessive heat
          impacts the different organs in the human body.
        </p>
      </div>
    </div>
  </div>

  <div class="cover__steps">
    <div class="cover__step" data-step="reveal"></div>
    <div class="cover__step" data-step="handover"></div>
    <div class="cover__step" data-step="hold"></div>
  </div>
</section>

<style>
  .cover {
    position: relative;
    background: var(--paper);
  }

  .cover__stage {
    position: sticky;
    top: 0;
    height: 100svh;
    overflow: hidden;
  }

  /* Full-bleed: the root <svg> carries `preserveAspectRatio="… slice"`, so the
     16:9 artwork fills the viewport and overflows on the short axis rather than
     letterboxing. The headline still lands in empty artwork because the left
     half of the illustration is bare at every crop. */
  .cover__frame {
    position: absolute;
    inset: 0;
  }

  .cover__art,
  .cover__art :global(svg) {
    width: 100%;
    height: 100%;
  }

  .cover__copy {
    position: absolute;
    inset: 0 auto 0 0;
    width: 50%;
    padding-left: clamp(32px, 5.5%, 96px);
    padding-right: 24px;
    display: grid;
    align-content: center;
    pointer-events: none;
  }

  .cover__titlewrap {
    grid-area: 1 / 1;
    position: relative;
  }

  .cover__title {
    font-family: 'Roboto Serif', serif;
    font-optical-sizing: auto;
    margin: 0;
    color: var(--blue);
  }

  .cover__title--outline {
    position: absolute;
    inset: 0;
    color: transparent;
    -webkit-text-stroke: var(--outline-width, 0px) var(--orange);
    /* Keeps the ring crisp where letters get tight at 45px. */
    paint-order: stroke fill;
  }

  .cover__line {
    display: block;
    white-space: nowrap;
  }

  .cover__line--lead {
    font-size: 45px;
    font-weight: 600;
    line-height: 55px;
    letter-spacing: -0.01em;
  }

  .cover__line--sub {
    font-size: 32px;
    font-weight: 400;
    line-height: 42px;
    margin-top: 6px;
    white-space: normal;
    text-wrap: balance;
  }

  .cover__cue {
    display: flex;
    align-items: center;
    gap: 12px;
    margin-top: 42px;
    color: var(--orange);
    font-family: 'Lora', serif;
    font-size: 13px;
    letter-spacing: 0.22em;
    text-transform: uppercase;
  }

  .cover__cue svg {
    animation: nudge 1.9s ease-in-out infinite;
  }

  @keyframes nudge {
    0%,
    100% {
      transform: translateY(-4px);
      opacity: 0.55;
    }
    50% {
      transform: translateY(5px);
      opacity: 1;
    }
  }

  .cover__strap {
    grid-area: 1 / 1;
    max-width: 30ch;
    margin: 0;
    font-family: 'Lora', serif;
    font-size: 22px;
    line-height: 36px;
    color: var(--ink);
    border-left: 4px solid var(--orange);
    padding-left: 22px;
  }

  .cover__steps {
    position: relative;
    margin-top: -100svh;
    pointer-events: none;
  }

  /* The sticky stage stays pinned for (total steps - 100svh). `hold` buys a beat
     of stillness on the standfirst and then supplies the 100svh that carries the
     whole scene up and out under the orange strip. */
  .cover__step[data-step='reveal'] {
    height: 140svh;
  }

  .cover__step[data-step='handover'] {
    height: 120svh;
  }

  .cover__step[data-step='hold'] {
    height: 130svh;
  }

  /* ---------------------------------------------------------------- phones
     The portrait artwork puts the sun and body low in the frame, so the copy
     takes the empty ground at the top — centred rather than ranged left, which
     is what the desktop's left-half column needs but reads as lopsided over a
     centred composition. */
  @media (max-width: 767px) {
    .cover__copy {
      inset: 0;
      width: auto;
      padding: 9svh var(--gutter) 0;
      align-content: start;
      justify-items: center;
      text-align: center;
    }

    .cover__cue {
      justify-content: center;
    }

    .cover__line--lead {
      font-size: 30px;
      line-height: 38px;
      white-space: normal;
    }

    .cover__line--sub {
      font-size: 21px;
      line-height: 29px;
    }

    /* Centred copy cannot carry a left rule — it becomes a rule down one side
       of a centred block. Moved above the text instead. */
    .cover__strap {
      font-size: 17px;
      line-height: 28px;
      max-width: 32ch;
      margin: 0 auto;
      border-left: none;
      border-top: 4px solid var(--orange);
      padding: 20px 0 0;
    }

  }
</style>

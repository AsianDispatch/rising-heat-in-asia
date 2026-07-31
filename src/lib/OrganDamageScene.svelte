<script>
  import { onMount, tick } from 'svelte';
  import gsap from 'gsap';
  import { loadSvg, svgImagesReady, asset } from './svg.js';
  import { chase, scrub, pinned, reducedMotion } from './scroll.js';
  import { pick } from './viewport.js';

  let markup = $state('');

  let section;
  let stage;
  let art;
  let title;

  /**
   * Each organ ships as three stacked layers in the artwork: the colour group
   * (`<Organ>-2`), a greyscale stand-in shown while the organ is not the
   * subject, and an outer halo (`*_Fill_Image`) that is pulsed to point the
   * reader at whichever organ the copy is discussing.
   *
   * Note the artwork spells the kidney's grey group with a lowercase "g" while
   * the other three are capitalised, so the lookup tries both.
   */
  const ORGANS = [
    { key: 'Heart', label: 'heart' },
    { key: 'Brain', label: 'brain' },
    { key: 'Liver', label: 'liver' },
    { key: 'Kidney', label: 'kidneys' }
  ];

  let layers = [];
  let active = -1;
  let pulseTimer;

  function pulse(organ) {
    gsap.to(organ.halo, {
      opacity: 0.2,
      duration: 0.9,
      ease: 'sine.inOut',
      repeat: -1,
      yoyo: true
    });
  }

  /**
   * Brings one organ to colour, returns the rest to grey, and moves the pulse.
   * Pass -1 to return the whole body to grey (the headline state).
   */
  function focus(index) {
    if (index === active) return;
    active = index;
    pulseTimer?.kill();

    layers.forEach((organ, i) => {
      const on = i === index;
      // The halo pulses inside the colour group, so its own tween has to be
      // cleared before the group's opacity is handed to a new tween.
      if (organ.halo) {
        gsap.killTweensOf(organ.halo);
        gsap.set(organ.halo, { opacity: 1 });
      }
      if (organ.colour.length) {
        gsap.to(organ.colour, { opacity: on ? 1 : 0, duration: 0.7, ease: 'power2.out', overwrite: 'auto' });
      }
      if (organ.grey) {
        gsap.to(organ.grey, { opacity: on ? 0 : 1, duration: 0.7, ease: 'power2.out', overwrite: 'auto' });
      }
    });

    // The brief asks for the pulse to begin once the organ is *fully* visible,
    // so it waits out the crossfade rather than riding it.
    if (layers[index]?.halo) pulseTimer = gsap.delayedCall(0.8, () => pulse(layers[index]));
  }

  onMount(async () => {
    markup = await loadSvg(pick('organ-damage.svg', 'organ-damage-mobile.svg'));
    await tick();

    const svg = art.querySelector('svg');
    await svgImagesReady(svg);

    /**
     * Layers are resolved by *structure*, not by exact ids, because successive
     * re-exports keep renaming things. Every organ is a wrapper group holding
     * one greyed-out stand-in and one or more coloured layers, so:
     *
     *   grey   = the child whose id ends in _grey (either capitalisation)
     *   colour = every other child of the wrapper
     *   halo   = the glow layer, which is what gets pulsed
     *
     * That survives both shapes the artwork has arrived in. The heart nests its
     * halo, fill and outline inside a single `Heart-2`; the kidney's latest
     * export leaves the glow (`Kidney-2`) and the fill (misleadingly named
     * `Black_White_2_Image`, though it is the coloured one) as *siblings* of the
     * grey. Matching `${key}-2` alone treated only the glow as the colour and
     * left the fill switched on permanently underneath.
     *
     * The halo must not also be a member of `colour`, or `focus` and the pulse
     * would tween the same opacity against each other — hence dropping a level
     * to the glow group's own child when there is no named `*_Fill_Image`.
     */
    layers = ORGANS.map(({ key }) => {
      const wrapper = svg.querySelector(`#${CSS.escape(key)}`);
      const children = wrapper ? [...wrapper.children] : [];
      const grey = children.find((el) => /_grey$/i.test(el.id)) ?? null;
      const colour = children.filter((el) => el !== grey);
      const named = svg.querySelector(`#${CSS.escape(`${key}_Fill_Image`)}`);

      return {
        colour,
        grey,
        halo: named ?? colour[0]?.firstElementChild ?? null
      };
    });

    const broken = ORGANS.filter((o, i) => !layers[i].colour.length || !layers[i].grey).map((o) => o.key);
    if (broken.length) console.warn('[organ scene] layers not found in artwork:', broken.join(', '));

    // Landing state: every organ greyed out, as briefed.
    gsap.set(layers.flatMap((o) => o.colour), { opacity: 0 });
    gsap.set(layers.map((o) => o.grey).filter(Boolean), { opacity: 1 });

    const panels = [...stage.querySelectorAll('.panel')];
    const steps = [...section.querySelectorAll('.organs__step')];

    /**
     * Panels here run far longer than the Vaishnavi cards — the heart panel is
     * taller than the viewport — so a fixed step height would either race them
     * past unread or leave dead scroll after the short ones. Sizing each step
     * to its own panel makes every one drift at 1x: travel is 104svh from `y`
     * plus the panel's own height from `yPercent`, so the step matches that.
     */
    const sizeSteps = () => {
      // Measure against the stage, which is exactly 100svh, rather than
      // window.innerHeight. On mobile innerHeight tracks the address bar while
      // every other height here is svh — mixing the two would put the pinning
      // maths out by however much browser chrome happens to be showing.
      const svh = stage.getBoundingClientRect().height / 100;
      panels.forEach((panel, i) => {
        const h = panel.getBoundingClientRect().height / svh;
        steps[i].style.height = `${Math.max(140, Math.round(104 + h))}svh`;
      });
    };
    // Panel heights depend on the webfonts, but a stalled font CDN must not
    // stop the scene wiring up — measure late if we can, on time regardless.
    await Promise.race([
      document.fonts?.ready ?? Promise.resolve(),
      new Promise((resolve) => setTimeout(resolve, 3000))
    ]);
    sizeSteps();

    gsap.set(panels, { y: '52svh', yPercent: 50, opacity: 0 });

    const panelTracks = panels.map((panel) =>
      gsap
        .timeline({ paused: true })
        .fromTo(
          panel,
          { y: '52svh', yPercent: 50 },
          { y: '-52svh', yPercent: -50, duration: 10, ease: 'none' },
          0
        )
        .fromTo(panel, { opacity: 0 }, { opacity: 1, duration: 0.8, ease: 'power2.out' }, 0.6)
        .to(panel, { opacity: 0, duration: 0.6, ease: 'power2.in' }, 9.4)
    );

    const titleOut = gsap
      .timeline({ paused: true })
      .to(title, { y: '-110svh', opacity: 0, duration: 1, ease: 'power2.in' }, 0);

    /**
     * Parallax entrance: the artwork drifts and settles as the section arrives,
     * reaching rest exactly as the stage pins.
     *
     * The drift has to stay inside the overscan the scale-up provides, or the
     * stage's own background shows above the artwork as a white sliver. At
     * scale 1.12 the art overhangs by 6svh top and bottom, so a 5svh drift keeps
     * a vh in hand.
     */
    const entrance = gsap
      .timeline({ paused: true })
      .fromTo(art, { y: '5svh', scale: 1.12 }, { y: '0svh', scale: 1, duration: 1, ease: 'none' }, 0);

    if (reducedMotion) {
      entrance.progress(1);
      titleOut.progress(0);
      focus(0);
      gsap.set(panels, { clearProps: 'transform', opacity: 1 });
      return;
    }

    const teardown = [
      scrub(section, (box) => (window.innerHeight - box.top) / window.innerHeight, chase(entrance, 0.3)),
      // The headline is scrubbed against the intro spacer, not the heart step,
      // so it starts clearing the instant the stage pins and is gone by the
      // time the first panel is due. Hanging it off the heart step meant it sat
      // motionless for the whole intro before it would budge.
      scrub(section.querySelector('.organs__intro'), pinned(), chase(titleOut, 0.25)),
      ...steps.map((step, i) =>
        scrub(step, pinned(), (p) => {
          // Applied straight, not chased: a panel that travels *with* the page
          // must not lag it.
          panelTracks[i].progress(p);
          // The active organ is derived from the same measurement rather than
          // from a Scrollama step event. Steps are contiguous, so exactly one
          // is ever mid-progress — and unlike a crossing-based observer this
          // cannot be skipped by a scrollbar drag, then leave the wrong organ
          // lit for the rest of the scene.
          //
          // The 0.05 floor matches the panel's fade-in: below it the organ
          // would light up before its copy had arrived, which is why the heart
          // appeared to come out of grey too early. Between steps no organ is
          // re-focused, so the outgoing one holds rather than flashing grey.
          //
          // Two panels per organ, so the organ index is half the step index.
          // focus() early-returns on an unchanged index, which is what keeps
          // the halo pulsing straight through the pair instead of restarting.
          if (p > 0.05 && p < 1) focus(Math.floor(i / 2));
          // Reversing back under the first step means the reader is on the
          // headline again, so the body returns to all-grey. Only the first
          // step does this: for the others a low progress just means the
          // previous organ's step is still running, and clearing there would
          // strobe the body grey at every boundary.
          else if (i === 0 && p <= 0.05) focus(-1);
        })
      )
    ];

    const onResize = () => sizeSteps();
    window.addEventListener('resize', onResize);

    return () => {
      window.removeEventListener('resize', onResize);
      pulseTimer?.kill();
      teardown.forEach((stop) => stop());
    };
  });
</script>

<section class="organs" bind:this={section}>
  <div class="organs__stage" bind:this={stage}>
    <div class="organs__art" bind:this={art} aria-hidden="true">
      {@html markup}
    </div>

    <h2 class="organs__title" bind:this={title}>The Organ Damage</h2>

    <!-- Two panels per organ: the doctor's quote lands first and the detail
         follows, so a single very long block is not asked to carry a whole
         step. The organ stays lit across both — see focus(⌊i/2⌋) above. -->
    <div class="organs__panels">
      <article class="panel">
        <h2>The Heart</h2>
        <blockquote class="quote">
          To keep the body cool, blood-vessels will start dilating, and they become warmer. So, the
          sweating increases. Sweating is also a part of the body’s mechanism to cool down. Whenever
          there is sweating, there is a loss of salt and electrolytes from the body. It can cause a
          decrease in the total body water as well as the electrolytes. Now, suppose somebody is
          healthy, all these things are manageable. But when somebody who has [a] heart disease, is
          a patient of heart failure, or has blocked arteries, or high blood-pressure, this can cause
          issues with the heart.
        </blockquote>
        <p class="attrib">
          <img class="attrib__photo" src={asset('gupta.webp')} alt="" loading="lazy" />
          <span
            >Dr Rahul Gupta, Director and Head of Cardiology and Structural Heart Program, Gleneagles
            Hospitals</span
          >
        </p>
      </article>

      <article class="panel">
        <p>Dr Gupta said that the water and electrolyte imbalances can cause:</p>
        <ol class="pointers">
          <li>
            <a
              href="https://www.monash.edu/__data/assets/pdf_file/0003/3511965/Heart-Health-in-Heat-Factsheet-Health-Professionals.pdf"
              target="_blank"
              rel="noopener noreferrer">Blood pressure</a
            > to come down.
          </li>
          <li>Side effects of medicines (if the patient is already on medication) can become pronounced.</li>
          <li>If there is persistent electrolyte imbalance, it can lead to rhythm problems.</li>
        </ol>
        <p>
          A study published in
          <a
            href="https://www.thelancet.com/action/showPdf?pii=S2542-5196%2822%2900117-6"
            target="_blank"
            rel="noopener noreferrer">2022</a
          > said that “a 1°C increase in temperature was positively associated with cardiovascular
          disease-related mortality across all considered diagnoses. The overall risk of
          cardiovascular disease-related mortality increased by 2.1 percent.”
        </p>
      </article>

      <article class="panel">
        <h2>The Brain</h2>
        <blockquote class="quote">
          The bad impact on the brain—especially for the neurological side—is that these heat waves
          can increase certain neurological disorders because the brain as well as the nerves are
          very sensitive to high core [body] temperatures. It can damage the nerves, which are present in
          the brain as well as the spinal nerves. It can also damage the blood-brain barrier.
        </blockquote>
        <p class="attrib">
          <img class="attrib__photo" src={asset('agarwal.webp')} alt="" loading="lazy" />
          <span>Dr Puneet Agarwal, Vice-Chairman of Neurology, Max Healthcare</span>
        </p>
      </article>

      <article class="panel">
        <p>
          Dr Agarwal said that if the core body temperature goes beyond over 40°C or 104°F, then the
          nerves in the body and blood-brain barrier gets affected and damaged. This can lead to
          swelling in the nerves and brain.
        </p>
        <p>The usual symptoms are:</p>
        <ol class="pointers">
          <li>Irritability</li>
          <li>Disorientation</li>
          <li>Weakness in the arms and legs of individuals</li>
          <li>
            If the situation is not corrected, it can go to the next level where one can experience
            more disorientation, drowsiness, and seizures.
          </li>
        </ol>
        <p>
          <a
            href="https://www.sciencedirect.com/science/article/pii/S0147651324003142"
            target="_blank"
            rel="noopener noreferrer">Multiple</a
          >
          <a
            href="https://pmc.ncbi.nlm.nih.gov/articles/PMC11780725/"
            target="_blank"
            rel="noopener noreferrer">studies</a
          > have concluded that long-term exposure to extreme high temperatures can lead to cognitive
          decline.
        </p>
      </article>

      <article class="panel">
        <h2>The Liver</h2>
        <blockquote class="quote">
          When the core [body] temperature goes above 40°C, it causes hepatocyte [damage], meaning
          liver cells damage and necrosis. There could also be dehydration. Dehydration would lead to
          reduced blood flow. That will cause an ischemia-reperfusion injury because of the sluggish
          flow or reduced flow.
        </blockquote>
        <p class="attrib">
          <img class="attrib__photo" src={asset('kalal.webp')} alt="" loading="lazy" />
          <span
            >Dr Chetan Kalal, Associate Director, Hepatology and Liver Transplant, Gleneagles
            Hospital</span
          >
        </p>
      </article>

      <article class="panel">
        <p>Dr Kalal said that the liver is among the first organs to fail in these extreme heat conditions.</p>
        <p>
          A research
          <a
            href="https://pmc.ncbi.nlm.nih.gov/articles/PMC12888582/"
            target="_blank"
            rel="noopener noreferrer">paper</a
          > published in January 2026 also highlighted that the liver is one of the earliest organs to
          be damaged in case of a heat-induced multiple organ dysfunction syndrome. The paper said that
          the liver is particularly vulnerable to temperature fluctuations. Acute liver injury (ALI) and
          acute liver failure (ALF) are serious complications and are direct causes of patient death.
        </p>
      </article>

      <article class="panel">
        <h2>The Kidneys</h2>
        <blockquote class="quote">
          People who have pre-existing hypertension, diabetes, chronic kidney disease are at risk of
          developing further worsening of kidney functions. This is because of the excess volume
          depletion due to profuse sweating causing further kidney injury. People who do not have any
          previous kidney problems are also at risk of developing acute kidney injury.
        </blockquote>
        <p class="attrib">
          <img class="attrib__photo" src={asset('sathiyan.webp')} alt="" loading="lazy" />
          <span>Dr S Sathiyan, Senior Consultant, Nephrology, SIMS Hospital</span>
        </p>
      </article>

      <article class="panel">
        <p>He said that extreme heat can also lead to:</p>
        <ol class="pointers">
          <li>Heat stroke, which can cause muscle injury and release toxins potentially causing further kidney injury.</li>
          <li>Increased incidence of urinary tract infections.</li>
          <li>People with kidney stones may experience increased incidence of stone-related cases.</li>
        </ol>
        <p>
          A research
          <a
            href="https://www.sciencedirect.com/science/article/pii/S2468024926000331"
            target="_blank"
            rel="noopener noreferrer">paper</a
          > published in March 2026 noted, “Multiple studies across diverse settings have shown
          increased hospital admissions for acute kidney injury on days of high ambient temperature and
          during heatwave.”
        </p>
      </article>
    </div>
  </div>

  <!-- Pure scroll spacers; heights for the organ steps are set from their
       panels at runtime. -->
  <div class="organs__steps" aria-hidden="true">
    <div class="organs__intro"></div>
    <!-- One per panel: two for each of the four organs. -->
    <div class="organs__step"></div>
    <div class="organs__step"></div>
    <div class="organs__step"></div>
    <div class="organs__step"></div>
    <div class="organs__step"></div>
    <div class="organs__step"></div>
    <div class="organs__step"></div>
    <div class="organs__step"></div>
    <div class="organs__tail"></div>
  </div>
</section>

<style>
  .organs {
    position: relative;
    background: var(--paper);
  }

  .organs__stage {
    position: sticky;
    top: 0;
    height: 100svh;
    overflow: hidden;
  }

  .organs__art,
  .organs__art :global(svg) {
    width: 100%;
    height: 100%;
  }

  /* The artwork puts the body in the right-hand third, so the headline and the
     panels both live in the empty left half. */
  .organs__title {
    position: absolute;
    top: 50%;
    left: var(--gutter);
    transform: translateY(-50%);
    width: min(48%, 620px);
    margin: 0;
    font-size: 64px;
    line-height: 72px;
    color: var(--orange);
  }

  .organs__panels {
    position: absolute;
    inset: 0;
    display: grid;
    align-items: center;
    justify-items: start;
    padding-left: var(--gutter);
    pointer-events: none;
  }

  .panel {
    grid-area: 1 / 1;
    width: min(48%, 620px);
    /* Translucent so the body artwork reads through the panel rather than being
       blocked out by it. At 0.6 over the pale left-hand background the deep ink
       still measures ~6.8:1, comfortably past AA — the panels sit clear of the
       body itself, which is the only dark region that would erode that. */
    background: rgba(115, 165, 202, 0.6);
    color: var(--ink-on-blue);
    padding: 32px 36px 34px;
    border-radius: 2px;
    box-shadow: 0 24px 60px -26px rgba(20, 30, 40, 0.6);
    pointer-events: auto;
    will-change: transform, opacity;
  }

  .panel h2 {
    color: var(--ink-on-blue);
    margin: 0 0 20px;
  }

  .panel :global(a) {
    color: var(--ink-on-blue);
    text-decoration-thickness: 2px;
  }

  .panel :global(a:hover) {
    color: var(--cream);
  }

  .organs__steps {
    position: relative;
    margin-top: -100svh;
    pointer-events: none;
  }

  /* The headline's exit runs across this spacer, so its height is the length of
     that exit — not a dwell. The headline already gets its reading time while
     the section scrolls up into place. */
  .organs__intro {
    height: 55svh;
  }

  .organs__step {
    height: 160svh;
  }

  /* Exactly 100svh — keeps the stage pinned for the whole of the last step, then
     carries it away. */
  .organs__tail {
    height: 100svh;
  }

  /* ---------------------------------------------------------------- phones
     The portrait artwork fills the frame with the body, so there is no empty
     column to sit beside — the headline and panels run full width over it. */
  @media (max-width: 767px) {
    /* The portrait artwork starts the body at y=300 of its 1922-unit viewBox —
       the top 15.6% is empty ground. On a portrait phone the art is
       height-constrained by `slice`, so that share maps straight onto the
       stage and the headline can sit in the gap above the figure rather than
       across its chest. 14svh leaves a little margin against the shoulders. */
    .organs__title {
      top: 0;
      left: var(--gutter);
      right: var(--gutter);
      width: auto;
      height: 14svh;
      display: grid;
      align-content: center;
      transform: none;
      /* Centred here, unlike desktop: there the headline sits in the empty
         left column beside the figure and reads as a column head, but over a
         centred portrait body a left-aligned line looks adrift. */
      text-align: center;
      font-size: clamp(26px, 7.5vw, 38px);
      line-height: 1.14;
    }

    .organs__panels {
      padding: 0 var(--gutter);
    }

    .panel {
      width: 100%;
      padding: 22px 20px 24px;
      /* Denser than the desktop 0.6: here the panel sits over the body itself
         rather than clear background, so the copy needs more to hold on to. */
      background: rgba(115, 165, 202, 0.88);
    }
  }
</style>

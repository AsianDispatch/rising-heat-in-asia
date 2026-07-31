<script>
  import { onMount } from 'svelte';
  import gsap from 'gsap';
  import { asset } from './svg.js';
  import { scrub, pinned, reducedMotion } from './scroll.js';
  import { dissolver, blendFor } from './crossfade.js';
  import { pick } from './viewport.js';

  let section;
  let stage;
  let visuals = [];

  // Portrait crops on phones, landscape on everything else.
  const backdrops = [1, 2, 3].map((n) => pick(`affected-${n}.webp`, `affected-${n}-mobile.webp`));

  onMount(() => {
    const dissolve = dissolver(visuals);

    const cards = [...stage.querySelectorAll('.card')];
    const steps = [...section.querySelectorAll('.affected__step')];

    gsap.set(cards, { y: '52svh', yPercent: 50, opacity: 0 });

    // Same continuous drift as the other case studies: `y` in vh places the
    // centre, `yPercent` cancels the card's own half-height, so every card
    // enters at the bottom edge and leaves at the top edge whatever its size.
    const tracks = cards.map((card) =>
      gsap
        .timeline({ paused: true })
        .fromTo(
          card,
          { y: '52svh', yPercent: 50 },
          { y: '-52svh', yPercent: -50, duration: 10, ease: 'none' },
          0
        )
        .fromTo(card, { opacity: 0 }, { opacity: 1, duration: 1.2, ease: 'power2.out' }, 1)
        .to(card, { opacity: 0, duration: 1.2, ease: 'power2.in' }, 8.6)
    );

    if (reducedMotion) {
      tracks.forEach((track) => track.progress(0.5));
      return;
    }

    const teardown = steps.map((step, i) =>
      scrub(step, pinned(), (p) => {
        tracks[i].progress(p);
        // The backdrop dissolves across the tail of each step, written straight
        // from scroll position rather than fired as a fixed tween at a step
        // boundary — that is what made the change lurch instead of passing
        // unnoticed under the reader's own motion.
        //
        // Only the step actually under way may drive it. Steps are contiguous,
        // so exactly one is ever strictly mid-progress; without this guard the
        // scene's opening frame has all three steps reporting 0 and the last
        // one wins, leaving the third image showing under the first card.
        if (p > 0 && p < 1) dissolve(i, blendFor(p));
        else if (i === 0 && p <= 0) dissolve(0, 0);
      })
    );

    return () => teardown.forEach((stop) => stop());
  });
</script>

<section class="affected" bind:this={section}>
  <div class="affected__stage" bind:this={stage}>
    <figure class="affected__visual" bind:this={visuals[0]}>
      <img src={asset(backdrops[0])} alt="A boy filling a container from a water tanker on a Delhi roadside in the heat." loading="lazy" />
    </figure>
    <figure class="affected__visual" bind:this={visuals[1]}>
      <img
        src={asset(backdrops[1])}
        alt="Yogendra Prasad, a survey worker, shielding his head with a cloth against the midday sun."
        loading="lazy"
      />
    </figure>
    <figure class="affected__visual" bind:this={visuals[2]}>
      <img src={asset(backdrops[2])} alt="A street vendor pushing a laden cycle cart along a sunlit road." loading="lazy" />
    </figure>

    <div class="affected__cards">
      <div class="card">
        <p>
          People who work outdoors during peak hours such as construction workers, farmers, and gig
          workers are the most vulnerable group to illnesses related to rising temperature. People
          with pre-existing medical conditions, elderly, children, and pregnant women also come under
          this category.
        </p>
      </div>

      <div class="card">
        <p>
          I met Yogendra Prasad, 33, who hails from Ayodhya, Uttar Pradesh, India and works for a company
          that conducts surveys in Delhi. He travels everyday via bus to meet people and takes
          photographs of shops in Delhi to collect data for his company. Prasad says he faces
          difficulties in summers and sometimes experiences dizziness but he has to do his work.
        </p>
      </div>

      <div class="card">
        <p>There are many more like Prasad.</p>
        <p>
          Dr Subarna Goswami, a public-health administrator based in West Bengal, argued that the
          construction workers, people working on the roads under the sun, and the working class are
          the
        </p>
        <p class="blurb">“people who contribute the least to this global warming but are the worst victims.”</p>
      </div>
    </div>
  </div>

  <div class="affected__steps" aria-hidden="true">
    <div class="affected__step"></div>
    <div class="affected__step"></div>
    <div class="affected__step"></div>
    <div class="affected__tail"></div>
  </div>
</section>

<style>
  .affected {
    position: relative;
    background: var(--paper);
  }

  .affected__stage {
    position: sticky;
    top: 0;
    height: 100svh;
    overflow: hidden;
  }

  .affected__visual {
    position: absolute;
    inset: 0;
    margin: 0;
    will-change: opacity, transform;
  }

  .affected__visual img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  .affected__cards {
    position: absolute;
    inset: 0;
    z-index: 2;
    display: grid;
    place-items: center;
    padding: 0 var(--gutter);
    pointer-events: none;
  }

  .card {
    grid-area: 1 / 1;
    width: min(100%, 620px);
    box-shadow: 0 24px 60px -26px rgba(30, 20, 10, 0.7);
    will-change: transform, opacity;
  }

  .affected__steps {
    position: relative;
    margin-top: -100svh;
    pointer-events: none;
  }

  .affected__step {
    height: 115svh;
  }

  .affected__tail {
    height: 100svh;
  }
</style>

<script>
  import { onMount, tick } from 'svelte';
  import gsap from 'gsap';
  import { loadSvg, svgImagesReady, asset } from './svg.js';
  import { chase, scrub, pinned, reducedMotion } from './scroll.js';
  import { dissolver, blendFor } from './crossfade.js';
  import { pick } from './viewport.js';

  let markup = $state('');

  let section;
  let mapHost;
  let stage;
  let visuals = [];

  const SVG_NS = 'http://www.w3.org/2000/svg';

  // Portrait artwork on phones, 16:9 on everything else. Chosen once at mount —
  // see viewport.js for why this is not reactive.
  const illustration1 = pick('vaishnavi-1.webp', 'vaishnavi-1-mobile.webp');
  const illustration2 = pick('vaishnavi-2.webp', 'vaishnavi-2-mobile.webp');

  /** Dissolves the sticky artwork between steps. */
  let dissolve = () => {};

  onMount(async () => {
    markup = await loadSvg(pick('metro-map.svg', 'metro-map-mobile.svg'));
    await tick();

    const svg = mapHost.querySelector('svg');
    await svgImagesReady(svg);

    dissolve = dissolver(visuals);

    /* ------------------------------------------------------------------ route
       The numbered paths are the leg-by-leg segments of Vaishnavi's commute.
       They start hidden and light up in order, so the reader watches her cover
       the distance rather than being shown a finished line.

       Selected by numeric id rather than by parent group: the desktop artwork
       puts 51 of them inside a "Blue line" group, the portrait one has 34 in an
       unnamed group. Matching on the ids themselves works for both, and for
       whatever the next re-export contains. */
    const segments = [...svg.querySelectorAll('path[id]')]
      .filter((path) => /^\d+$/.test(path.id))
      .sort((a, b) => Number(a.id) - Number(b.id));
    gsap.set(segments, { opacity: 0 });

    // A head marker rides the last-lit segment. Positioning it needs each
    // segment's centre, which is only knowable once the SVG is laid out.
    const stops = segments.map((path) => {
      const box = path.getBBox();
      return [box.x + box.width / 2, box.y + box.height / 2];
    });

    const marker = document.createElementNS(SVG_NS, 'g');
    marker.setAttribute('class', 'route-head');
    marker.innerHTML =
      '<circle r="17" fill="#E87F24" opacity="0.28"/>' +
      '<circle r="8.5" fill="#FFC81E" stroke="#E87F24" stroke-width="3"/>';
    svg.appendChild(marker);
    gsap.set(marker, { opacity: 0, x: stops[0][0], y: stops[0][1] });

    const moveX = gsap.quickTo(marker, 'x', { duration: 0.5, ease: 'power3.out' });
    const moveY = gsap.quickTo(marker, 'y', { duration: 0.5, ease: 'power3.out' });

    const route = gsap
      .timeline({ paused: true })
      .to(segments, { opacity: 1, duration: 0.6, ease: 'none', stagger: { amount: 9.4 } }, 0)
      .to(marker, { opacity: 1, duration: 0.4 }, 0)
      .eventCallback('onUpdate', () => {
        const [x, y] = stops[Math.round(route.progress() * (stops.length - 1))];
        moveX(x);
        moveY(y);
      });

    /* ------------------------------------------------------------------ cards
       The cards live inside the pinned stage rather than in the scrolling
       column, because their arrival has to be timed against the artwork, not
       against their own position on the page. A card centred in its step box
       is already dead centre the instant the stage pins — the reader never
       sees the image on its own. Driving them from step progress instead lets
       each one wait out the crossfade and then rise into place.

       The stage clips, so "below the stage" is literally below the fold. */
    const cards = [...stage.querySelectorAll('.card')];
    const cardTracks = cards.map((card) => {
      gsap.set(card, { y: '52svh', yPercent: 50, opacity: 0 });
      return (
        gsap
          .timeline({ paused: true })
          // One unbroken drift across the whole step, linear, so the card
          // travels with the reader rather than parking mid-frame. Animating
          // `y` in vh together with `yPercent` is what makes every card start
          // exactly at the bottom edge and leave exactly at the top edge no
          // matter how tall it is: the vh term places the centre, the percent
          // term cancels the card's own half-height.
          .fromTo(
            card,
            { y: '52svh', yPercent: 50 },
            { y: '-52svh', yPercent: -50, duration: 10, ease: 'none' },
            0
          )
          // The fade is what holds the card back while the artwork settles, and
          // keeps it from hard-clipping against the top of the frame.
          .fromTo(card, { opacity: 0 }, { opacity: 1, duration: 1.2, ease: 'power2.out' }, 1)
          .to(card, { opacity: 0, duration: 1.2, ease: 'power2.in' }, 8.6)
      );
    });

    const steps = [...section.querySelectorAll('.case__step')];

    if (reducedMotion) {
      route.progress(1);
      cardTracks.forEach((track) => track.progress(0.5));
      return;
    }

    // Finish the commute at 85% of the step so the completed route gets a beat
    // on screen before the next card arrives.
    const teardown = [
      scrub(steps[0], pinned(0.85), chase(route, 0.4)),
      // Applied straight, not chased. `chase` exists to smooth lumpy *event*
      // input; `scrub` already samples the real rect every frame, so easing on
      // top would only make the card lag the page it is supposed to be
      // travelling with.
      ...steps.map((step, i) =>
        scrub(step, pinned(), (p) => {
          cardTracks[i].progress(p);
          // The artwork dissolves across the tail of each step, written straight
          // from scroll position. Handing this to a step *event* is what made
          // the change lurch: the tween ran on its own clock instead of the
          // reader's.
          //
          // Only the step actually under way may drive it — at the scene's
          // opening frame every step reports 0, and without this the last one
          // would win and show the final illustration behind the first card.
          if (p > 0 && p < 1) dissolve(i, blendFor(p));
          else if (i === 0 && p <= 0) dissolve(0, 0);
        })
      )
    ];

    return () => teardown.forEach((stop) => stop());
  });
</script>

<section class="case" bind:this={section}>
  <div class="case__stage" bind:this={stage}>
    <figure class="case__visual" bind:this={visuals[0]}>
      <div class="case__map" bind:this={mapHost}>
        {@html markup}
      </div>
    </figure>

    <figure class="case__visual" bind:this={visuals[1]}>
      <img
        src={asset(illustration1)}
        alt="Illustration of Vaishnavi Sharma sitting slumped on a metro station bench with her eyes closed, a water bottle beside her, the station concourse and a tower block behind."
      />
    </figure>

    <figure class="case__visual" bind:this={visuals[2]}>
      <img
        src={asset(illustration2)}
        alt="Illustration of Vaishnavi Sharma on the same bench, with two insets picking out the effects she describes: a comb clogged with fallen hair, and a patch of darkened, pigmented skin."
      />
    </figure>

    <div class="case__cards">
      <div class="card">
        <p class="dropcap">
          Thirty-year-old Vaishnavi Sharma works at an advertising agency in Gurugram and travels
          nearly 90 kilometers daily to reach her office from her home in Ghaziabad, Uttar Pradesh,
          India.
        </p>
      </div>

      <div class="card">
        <p class="blurb">She says travelling doesn’t drain her as much as the heat does.</p>
        <p>
          Detailing a recent incident, Sharma tells <i>Asian Dispatch</i>, “It was around 8:30 in the night,
          I left the office and reached the [Sikanderpur] metro station. By the time I reached, I felt
          drained because of the heat. I could not take the stairs or elevator. I had to sit there for
          five minutes and ask somebody to get me a bottle of water.”
        </p>
        <p>
          Sharma says she has been travelling long distances for work for years but now the sun feels
          harsher and unbearable. “You can’t sit without covering your face. Earlier, I was able to
          easily sit in an auto for a longer duration but now even if the temperature is comparatively
          lower, I feel I can’t step out.”
        </p>
      </div>

      <div class="card">
        <p>
          Sharma also spoke about developing skin allergies, experiencing hair loss, and pigmentation
          around her face, hands, and feet due to the heat.
        </p>
      </div>
    </div>
  </div>

  <!-- Pure scroll spacers: the cards they drive live in the stage above. -->
  <div class="case__steps" aria-hidden="true">
    <div class="case__step"></div>
    <div class="case__step"></div>
    <div class="case__step"></div>
    <div class="case__tail"></div>
  </div>
</section>

<style>
  .case {
    position: relative;
    background: var(--paper);
  }

  .case__stage {
    position: sticky;
    top: 0;
    height: 100svh;
    overflow: hidden;
  }

  /* Full-bleed, matching the cover: the artwork fills the viewport and crops on
     the short axis. `slice` on the root <svg> does this for the map, and
     `object-fit: cover` does it for the raster illustrations. */
  .case__visual {
    position: absolute;
    inset: 0;
    margin: 0;
    will-change: opacity, transform;
  }

  .case__map,
  .case__visual img {
    width: 100%;
    height: 100%;
  }

  .case__visual img {
    object-fit: cover;
  }

  .case__map :global(svg) {
    width: 100%;
    height: 100%;
  }

  /* Drawn in JS; keeps the head marker from swallowing pointer events. */
  .case__map :global(.route-head) {
    pointer-events: none;
  }

  .case__cards {
    position: absolute;
    inset: 0;
    z-index: 2;
    display: grid;
    place-items: center;
    padding: 0 var(--gutter);
    pointer-events: none;
  }

  .card {
    /* Stacked in one grid cell so every card rises through the same centre. */
    grid-area: 1 / 1;
    width: min(100%, 620px);
    /* Cards sit over photography rather than white, so the shadow does real
       work separating them from the artwork. */
    box-shadow: 0 24px 60px -26px rgba(30, 20, 10, 0.7);
    will-change: transform, opacity;
  }

  .case__steps {
    position: relative;
    margin-top: -100svh;
    /* Transparent spacers laid over the whole pinned scene — they exist only to
       give the scrubs something to measure, so they must not swallow clicks. */
    pointer-events: none;
  }

  /* Step 2 carries the longest card, so it gets the most dwell time. */
  .case__step:nth-child(1) {
    height: 115svh;
  }

  .case__step:nth-child(2) {
    height: 135svh;
  }

  .case__step:nth-child(3) {
    height: 110svh;
  }

  /* Exactly 100svh — it is what keeps the stage pinned for the full length of
     the last step, and then carries it away. */
  .case__tail {
    height: 100svh;
  }
</style>

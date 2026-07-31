<script>
  import { asset } from './svg.js';
  import { reveal } from './reveal.js';
  import TipsGraphic from './TipsGraphic.svelte';

  const CREDITS = [
    {
      name: 'Abhishek Anand',
      role: 'Reporter',
      photo: 'credit-abhishek.webp',
      url: 'https://asiandispatch.net/author/abhishek-anand/'
    },
    {
      name: 'Kritika Goel',
      role: 'Editor',
      photo: 'credit-kritika.webp',
      url: 'https://asiandispatch.net/author/kritika-goel/'
    },
    {
      name: 'Shivansh Srivastava',
      role: 'Graphics and Illustrations',
      photo: 'credit-shivansh.webp',
      url: 'https://asiandispatch.net/author/shivansh-srivastava/'
    }
  ];
</script>

<!-- No strip on either side: the vulnerable-groups scene runs straight into this
     one, so it takes the plain prose padding. -->
<section class="prose prose--forward">
  <div class="prose__inner">
    <h2 class="prose__block prose__block--lead" use:reveal>The Future That Lies Ahead</h2>

    <p class="prose__block" use:reveal>
      Professor Menon argues, “Given the pace of climate change, historical emissions, and the
      inertia of the climate system, there is almost nothing that governments can do that might make
      a difference over short to intermediate term. Over the long term, over a century or more, an
      immediate reduction in emissions will have an impact, but it will again take a long time to
      stabilise. It should be an absolute priority to reduce carbon emissions to levels of about a
      century ago, through the use of renewables.”
    </p>

    <p class="prose__block" use:reveal>
      He suggests that the governments across Asia should mitigate and adapt. Some of the long-term
      methods to deal with the rising temperature and climate change, at large, could be:
    </p>

    <ol class="prose__block pointers" use:reveal>
      <li>Planting trees</li>
      <li>Conserving fresh water</li>
      <li>Protecting against extreme events through better data and spatial modeling</li>
      <li>More responsive and fast disaster management</li>
      <li>Restoring mangroves in coastal areas</li>
    </ol>

    <h2 class="prose__block" use:reveal>The ‘Cool’ Tips That Can Help You Beat The Heat</h2>

    <p class="prose__block tips__prompt" use:reveal>
      Tap a number to read each tip.
    </p>

    <!-- The written list that used to sit under this graphic is gone; each tip
         now lives on its own hotspot, and in that hotspot's accessible name. -->
    <div class="prose__block" use:reveal>
      <TipsGraphic />
    </div>

    <footer class="prose__block credits" use:reveal>
      <h2 class="credits__title">Credits</h2>
      <ul class="credits__list">
        {#each CREDITS as person (person.photo)}
          <li class="credits__person">
            <!-- Portrait and name are one link, and the portrait's alt is empty
                 on purpose: the link already announces the name, so describing
                 the photo too would have screen readers read it twice. New tab
                 because the story runs inside the publisher's own page. -->
            <a class="credits__link" href={person.url} target="_blank" rel="noopener noreferrer">
              <img
                class="credits__photo"
                src={asset(person.photo)}
                alt=""
                loading="lazy"
                width="360"
                height="360"
              />
              <span class="credits__name">{person.name}</span>
            </a>
            <p class="credits__role">{person.role}</p>
          </li>
        {/each}
      </ul>
    </footer>
  </div>
</section>

<style>
  /**
   * The story turns here — from what heat does to what can be done about it —
   * so the ground shifts from the cream the rest of it is told on to a cool
   * blue. The cream holds for only the first 5%, just long enough to hide the
   * join with the scene above, then gives way across the whole section.
   *
   * `background-attachment` is left alone deliberately: the gradient is sized to
   * the section, so it resolves once and scrolls with the copy rather than
   * shifting under it.
   */
  .prose--forward {
    background: linear-gradient(to bottom, var(--cream) 0%, var(--cream) 5%, #90caf9 100%);
  }

  /* This section opens on a heading rather than a paragraph, so it should not
     carry the extra top margin the in-flow headings use. */
  .prose__block--lead {
    margin-top: 0;
  }

  .tips__prompt {
    font-size: 14px;
    line-height: 22px;
    font-style: italic;
    color: rgba(84, 84, 84, 0.85);
    margin-bottom: 6px;
  }

  .credits {
    margin-top: 64px;
    padding-top: 34px;
    border-top: 4px solid var(--orange);
  }

  .credits__title {
    margin: 0 0 30px;
    text-align: center;
    color: var(--dropcap);
  }

  /* A row on desktop, a column on a phone. `auto-fit` rather than a fixed
     three-column track so the names — which are very different lengths — each
     get the width they need instead of being squeezed into equal thirds. */
  .credits__list {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 28px 20px;
  }

  .credits__person {
    text-align: center;
  }

  .credits__photo {
    width: 132px;
    height: 132px;
    margin: 0 auto 14px;
    border-radius: 50%;
    object-fit: cover;
    background: rgba(84, 84, 84, 0.12);
  }

  /* The whole card is the target, so the tap area is the portrait rather than
     just the name — which matters on a phone. */
  .credits__link {
    display: block;
    color: var(--ink);
    text-decoration: none;
    border-radius: 6px;
  }

  .credits__name {
    display: block;
    font-family: 'Roboto Serif', serif;
    font-optical-sizing: auto;
    font-size: 17px;
    font-weight: 600;
    line-height: 24px;
    /* A quiet underline by default so the link is discoverable without turning
       the byline orange like body links; it firms up on hover. */
    text-decoration: underline;
    text-decoration-color: rgba(84, 84, 84, 0.4);
    text-decoration-thickness: 1px;
    text-underline-offset: 4px;
  }

  .credits__link:hover .credits__name,
  .credits__link:focus-visible .credits__name {
    color: var(--dropcap);
    text-decoration-color: currentColor;
    text-decoration-thickness: 2px;
  }

  .credits__link:focus-visible {
    outline: 3px solid var(--dropcap);
    outline-offset: 4px;
  }

  .credits__photo,
  .credits__name {
    transition: opacity 0.2s ease, color 0.2s ease;
  }

  .credits__link:hover .credits__photo {
    opacity: 0.88;
  }

  .credits__role {
    margin: 2px 0 0;
    font-size: 14px;
    line-height: 22px;
    color: rgba(84, 84, 84, 0.85);
  }

  @media (max-width: 767px) {
    .credits__list {
      grid-template-columns: 1fr;
      gap: 30px;
    }

    .credits__photo {
      width: 116px;
      height: 116px;
    }
  }
</style>

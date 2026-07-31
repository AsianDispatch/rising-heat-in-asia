<script>
  import { onMount } from 'svelte';
  import { asset } from './svg.js';
  import { reveal } from './reveal.js';

  let chart;

  onMount(() => {
    /**
     * The chart is now our own file served from the same origin, which makes
     * sizing exact rather than a negotiation: its height can simply be read.
     * No postMessage protocol, no third-party script, and nothing to fall back
     * on if a message never arrives — the previous Flourish and Datawrapper
     * embeds both needed that dance because they were cross-origin.
     *
     * It re-fits on load and whenever the chart's own content reflows, which is
     * what a responsive SVG does on every viewport change.
     */
    let observer;

    const fit = () => {
      const doc = chart?.contentDocument;
      const body = doc?.body;
      if (!body) return;

      // Measure the *content*, not the document element.
      // `documentElement.scrollHeight` is floored by the iframe's own height —
      // it reports back whatever height we last set, so the frame could shrink
      // to the CSS fallback and never below it. That is where the dead space
      // under the chart came from: 246px of chart inside a 420px frame.
      const height = Math.ceil(
        doc.querySelector('#noaa-diverging-bars-embed')?.getBoundingClientRect().height ||
          body.scrollHeight
      );
      if (height > 0) chart.style.height = `${height}px`;
    };

    const onLoad = () => {
      fit();
      const body = chart.contentDocument?.body;
      if (body && 'ResizeObserver' in window) {
        observer = new ResizeObserver(fit);
        observer.observe(body);
      }
    };

    chart?.addEventListener('load', onLoad);
    // Covers a cached frame that finished loading before this ran.
    if (chart?.contentDocument?.readyState === 'complete') onLoad();

    window.addEventListener('resize', fit);

    return () => {
      chart?.removeEventListener('load', onLoad);
      window.removeEventListener('resize', fit);
      observer?.disconnect();
    };
  });
</script>

<!-- Strip above (the linking note); below it runs straight into the pinned organ
     scene, which covers its own edge — so no bottom clearance. -->
<section class="prose prose--clear-top">
  <div class="prose__inner">
    <p class="prose__block" use:reveal>
      However, these cases are not limited to India or Bangladesh, the pattern is consistent across
      Asia.
    </p>

    <p class="prose__block" use:reveal>
      According to the
      <a
        href="https://wmo.int/news/media-centre/rising-temperatures-and-extreme-weather-hit-asia-hard"
        target="_blank"
        rel="noopener noreferrer">World Meteorological Organisation (WMO)</a
      >, Asia has warmed up faster than the global average in the recent decades.
    </p>

    <figure class="prose__block chart" use:reveal>
      <figcaption class="chart__title">Temperature Change in Asia (1900-2024)</figcaption>
      <iframe
        bind:this={chart}
        title="Temperature Change in Asia (1900-2024)"
        src={asset('asia-temperature-chart.html')}
        scrolling="no"
        loading="lazy"
      ></iframe>
    </figure>

    <p class="prose__block" use:reveal>
      It also accounted for
      <a
        href="https://www.who.int/news-room/fact-sheets/detail/climate-change-heat-and-health"
        target="_blank"
        rel="noopener noreferrer">45 percent</a
      > of the global heat-related deaths between 2000-2019.
    </p>

    <h2 class="prose__block prose__subhead" use:reveal>So, why is Asia warming up so fast?</h2>

    <p class="prose__block" use:reveal>
      Gautam Menon, a professor of physics and biology at Ashoka University, said that the greater
      rise in temperature is because of the region’s larger landmass.
    </p>

    <figure class="prose__block" use:reveal>
      <img
        src={asset('asia-map.webp')}
        alt="A world map with the continent of Asia highlighted."
        loading="lazy"
      />
    </figure>

    <blockquote class="prose__block quote" use:reveal>
      The impacts of climate change are not uniform across the globe, even as there is a general
      increase in global temperatures. The large continental landmass of Asia means that higher
      temperatures can be sustained over longer periods, and Asia has warmed significantly faster
      than the rest of the world. The experience of heat depends on several local factors, among
      them [is] built urban environments, as cities in Asia increasingly urbanise.
    </blockquote>

    <p class="prose__block attrib" use:reveal>
      <img class="attrib__photo" src={asset('menon.webp')} alt="" loading="lazy" />
      <span>Gautam Menon, Professor – Physics and Biology, Ashoka University</span>
    </p>

    <p class="prose__block" use:reveal>
      <a
        href="https://openknowledge.worldbank.org/server/api/core/bitstreams/23816c65-706c-42ab-89ee-d2a8df05f5eb/content"
        target="_blank"
        rel="noopener noreferrer">Studies</a
      > indicate that population growth and unplanned development are other factors which have
      led to an increase in the temperature.
    </p>

    <p class="prose__block" use:reveal>
      Menon also explained how this heat puts a burden on the human body. “Extreme heat places
      increased demands on the body, calling on greater resources. Unless one is well hydrated,
      increased demands are placed on the kidneys, among other organs, while heat stress affects
      every organ in both direct and indirect ways.”
    </p>
  </div>
</section>

<style>
  .chart {
    margin: 34px 0 40px;
  }

  .chart__title {
    font-family: 'Roboto Serif', serif;
    font-optical-sizing: auto;
    font-size: 18px;
    font-weight: 600;
    font-style: normal;
    line-height: 26px;
    color: var(--ink);
    opacity: 1;
    margin: 0 0 14px;
  }

  /* A starting height only — onMount measures the chart and replaces it. */
  .chart iframe {
    display: block;
    width: 100%;
    height: 420px;
    border: none;
  }
</style>

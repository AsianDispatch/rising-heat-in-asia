import { mount } from 'svelte';
import './app.css';
import App from './App.svelte';

// Scroll restoration fights sticky scenes that build their state on the way
// down, so always open the story at the top.
if ('scrollRestoration' in history) {
  history.scrollRestoration = 'manual';
}

/**
 * Puts the reader back where they were after a breakpoint reload (see the
 * `onBreakpointChange` handler in App.svelte).
 *
 * Restoring by *fraction* rather than pixels is the point: the two layouts are
 * different heights, so an absolute offset would land somewhere unrelated. It
 * also has to wait for the document to stop growing — the organ scene sizes its
 * steps from its own panel heights once the webfonts land, which changes the
 * scrollable height well after `load`.
 */
{
  const resumeKey = 'rising-heat:resume';
  const fraction = Number(sessionStorage.getItem(resumeKey));
  sessionStorage.removeItem(resumeKey);

  if (fraction > 0) {
    const started = performance.now();
    let previousHeight = 0;
    let stableChecks = 0;

    // Polled on a timer rather than rAF: a tab that is backgrounded while the
    // story loads gets no animation frames at all, and the reader would come
    // back to find themselves at the top.
    const restore = () => {
      const height = document.documentElement.scrollHeight;
      stableChecks = height === previousHeight ? stableChecks + 1 : 0;
      previousHeight = height;

      const settled = stableChecks >= 3;
      const timedOut = performance.now() - started > 4000;
      if (settled || timedOut) scrollTo(0, fraction * (height - innerHeight));
      else setTimeout(restore, 100);
    };

    setTimeout(restore, 150);
  }
}

// Dev-only: `?at=3.2` opens the story 3.2 viewports down so a single beat of a
// sticky scene can be inspected without scrolling to it. Stripped from builds.
if (import.meta.env.DEV) {
  const at = Number(new URLSearchParams(location.search).get('at'));
  if (at > 0) {
    addEventListener('load', () => setTimeout(() => scrollTo(0, innerHeight * at), 400));
  }
}

export default mount(App, { target: document.getElementById('app') });

import { mount } from 'svelte';
import './document.css';
import './app.css';
import App from './App.svelte';

// Scroll restoration fights sticky scenes that build their state on the way
// down, so always open the story at the top.
if ('scrollRestoration' in history) {
  history.scrollRestoration = 'manual';
}

/**
 * Embedded in a CMS the story sits in an iframe, and the reader then sees two
 * scrollbars side by side: the host page's and ours. Ours is the redundant one
 * — it measures a frame the reader does not think of as a separate document —
 * so it is hidden, and only when we really are framed. Viewed directly at its
 * own URL the story keeps a normal scrollbar, which matters for review.
 *
 * Comparing window references is safe across origins; reading into `top` would
 * not be.
 */
if (window.self !== window.top) {
  document.documentElement.classList.add('is-embedded');

  /**
   * Tells the host page when the reader has started reading.
   *
   * A full-height iframe swallows the wheel: with the pointer over the story,
   * scrolling moves *our* document and the host page stays at its own scroll 0
   * forever. So the host's masthead never leaves, and any hide-on-scroll logic
   * in its theme never fires either — it is waiting for a scroll event that
   * will not come. The only place that knows the reader has begun is in here,
   * so we say so.
   *
   * Fires only on the transition, not per scroll event. The payload is a single
   * boolean and carries nothing about the reader, which is why '*' is an
   * acceptable target: the story does not know which origin will embed it.
   */
  let wasScrolled = null;

  const reportScroll = () => {
    const isScrolled = window.scrollY > 40;
    if (isScrolled === wasScrolled) return;
    wasScrolled = isScrolled;
    window.parent.postMessage({ type: 'rising-heat:scroll', scrolled: isScrolled }, '*');
  };

  window.addEventListener('scroll', reportScroll, { passive: true });
  reportScroll();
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

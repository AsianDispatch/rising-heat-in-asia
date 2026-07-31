import gsap from 'gsap';

export const reducedMotion =
  typeof window !== 'undefined' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Scroll input is lumpy — a trackpad flick can move 200px between two events,
 * and scrubbing a timeline straight from that reads as stutter. Instead of
 * scrubbing we *chase*: each update retargets a short eased tween on the
 * timeline's own playhead, so the motion stays continuous however coarse the
 * input is.
 *
 * @param {gsap.core.Timeline} timeline a paused timeline
 * @param {number} duration seconds the playhead takes to catch up
 */
export function chase(timeline, duration = 0.55) {
  if (reducedMotion) {
    return (progress) => timeline.progress(gsap.utils.clamp(0, 1, progress));
  }

  return (progress) => {
    gsap.to(timeline, {
      progress: gsap.utils.clamp(0, 1, progress),
      duration,
      ease: 'power2.out',
      overwrite: true
    });
  };
}

/**
 * Drives a scrubbed animation from where an element sits in the viewport.
 *
 * Scrollama owns the *discrete* half of this story — which step is current,
 * which visual and card belong to it — and it is reliable at that, because
 * IntersectionObserver always reports the correct end state. Its progress
 * events are a different matter: they can be skipped wholesale when the reader
 * jumps (Home/End, an anchor, a flung scrollbar), which strands a scrubbed
 * timeline half-played with no event coming to correct it. Measuring the rect
 * on a rAF-throttled scroll is both exact and self-healing — whatever the
 * reader does, the very next frame reconciles.
 *
 * @param {HTMLElement} element element whose travel defines the scrub
 * @param {(box: DOMRect) => number} measure maps its rect to raw 0–1 progress
 * @param {(progress: number) => void} apply usually a `chase` setter
 * @returns {() => void} teardown
 */
export function scrub(element, measure, apply) {
  let queued = false;

  const paint = () => {
    queued = false;
    apply(gsap.utils.clamp(0, 1, measure(element.getBoundingClientRect())));
  };

  const onScroll = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(paint);
  };

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  paint();

  return () => {
    window.removeEventListener('scroll', onScroll);
    window.removeEventListener('resize', onScroll);
  };
}

/**
 * Progress for a step sitting under a pinned stage. The steps are pulled up by
 * -100svh so each one starts flush with the top of the viewport: travel measured
 * from there runs 0 the instant the stage pins to 1 one step-height later.
 */
export const pinned =
  (fraction = 1) =>
  (box) =>
    -box.top / (box.height * fraction);

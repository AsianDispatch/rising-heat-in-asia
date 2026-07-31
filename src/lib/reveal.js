import { reducedMotion } from './scroll.js';

/**
 * Fades a block up the first time it comes into view.
 *
 * Deliberately an IntersectionObserver rather than a Scrollama step: Scrollama
 * detects a step by watching a 1px band at its offset line, which a short
 * paragraph can skip on a fast scroll and never come back from. A threshold
 * observer reports state rather than crossings, so it cannot be jumped over.
 *
 * Usage: <p class="prose__block" use:reveal>…</p>
 */
export function reveal(node) {
  if (reducedMotion) {
    node.classList.add('is-in');
    return;
  }

  const watcher = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add('is-in');
        watcher.unobserve(entry.target);
      }
    },
    { threshold: 0.15, rootMargin: '0px 0px -6% 0px' }
  );

  watcher.observe(node);
  return { destroy: () => watcher.disconnect() };
}

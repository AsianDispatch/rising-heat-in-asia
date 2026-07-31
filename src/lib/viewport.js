/**
 * Phone breakpoint. The mobile artwork is drawn 9:16 portrait, so this is the
 * point at which the portrait files start making more sense than the 16:9 ones.
 * Kept in step with the `--mobile` media queries in src/app.css.
 */
export const MOBILE = 767;

export const isMobile = () =>
  typeof window !== 'undefined' && window.matchMedia(`(max-width: ${MOBILE}px)`).matches;

/**
 * Picks between a desktop and a mobile asset once, at mount.
 *
 * Deliberately not reactive: the scenes inline their SVGs and read layer
 * geometry out of them at start-up, so swapping the file underneath a running
 * scene would mean rebuilding every timeline. Phones do not change width except
 * on rotation, and `onOrientation` below handles that by reloading.
 */
export const pick = (desktop, mobile) => (isMobile() ? mobile : desktop);

/**
 * Rotation crosses the breakpoint and invalidates every measurement a scene
 * took at mount, so the honest fix is a reload rather than a partial re-measure.
 * Only fires when the breakpoint is actually crossed — not for the address bar
 * growing and shrinking, which fires resize constantly on mobile browsers.
 */
export function onBreakpointChange(handler) {
  if (typeof window === 'undefined') return () => {};

  const query = window.matchMedia(`(max-width: ${MOBILE}px)`);
  let wasMobile = query.matches;

  const check = () => {
    if (query.matches === wasMobile) return;
    wasMobile = query.matches;
    handler(wasMobile);
  };

  // Both signals, deliberately. `change` is the precise one, but it does not
  // fire in every embedded or emulated context — DevTools' device toolbar being
  // the case that matters here, since that is how the mobile build gets
  // reviewed. Comparing the boolean on `resize` cannot miss, and costs nothing:
  // a phone's address bar fires resize constantly and every one of those is
  // filtered out by the comparison above.
  query.addEventListener('change', check);
  window.addEventListener('resize', check);

  return () => {
    query.removeEventListener('change', check);
    window.removeEventListener('resize', check);
  };
}

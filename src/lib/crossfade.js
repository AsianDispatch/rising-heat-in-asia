import gsap from 'gsap';

/**
 * Scroll-linked dissolve across a stack of absolutely-positioned layers.
 *
 * Two things made the previous, event-triggered version jerk:
 *
 *  1. It fired a fixed 0.75s tween at a step boundary, so the change happened
 *     on the animation's clock rather than the reader's. Scroll past quickly
 *     and the image lurches to catch up.
 *  2. Re-entering a transition snapped the outgoing layer to full opacity, and
 *     the incoming layer scaled 1.03 -> 1 as it faded. A zoom during a
 *     dissolve is exactly the thing the eye catches.
 *
 * So: no tween, no scale. Opacity is written straight from scroll position
 * every frame, which makes the change track the reader's thumb and disappear
 * into the motion they are already making.
 *
 * The outgoing layer is held fully opaque underneath while the incoming one
 * fades in above it, so the stack is never less than covered — two 50% layers
 * do not add up to one opaque one, which is what used to let the page flash
 * through mid-transition.
 *
 * @param {HTMLElement[]} layers stacked layers, first one visible initially
 * @returns {(base: number, blend: number) => void}
 *   `base` is the layer fully covering the stage; `blend` (0–1) is how far the
 *   *next* layer has dissolved in on top of it.
 */
export function dissolver(layers) {
  const stack = layers.filter(Boolean);
  if (!stack.length) return () => {};

  gsap.set(stack, { opacity: 0, zIndex: 0, scale: 1 });
  gsap.set(layers[0], { opacity: 1, zIndex: 1 });

  const opacityOf = new Map(stack.map((layer) => [layer, gsap.quickSetter(layer, 'opacity')]));
  let lastBase = 0;

  return (base, blend) => {
    const under = layers[base];
    const over = layers[base + 1];
    if (!under) return;

    // Restack only when the pair changes — quickSetter handles the per-frame
    // work, and touching z-index every frame would thrash style recalculation.
    if (base !== lastBase) {
      for (const layer of stack) {
        if (layer !== under && layer !== over) gsap.set(layer, { opacity: 0, zIndex: 0 });
      }
      gsap.set(under, { zIndex: 1 });
      if (over) gsap.set(over, { zIndex: 2 });
      lastBase = base;
    }

    opacityOf.get(under)(1);
    if (over) opacityOf.get(over)(gsap.utils.clamp(0, 1, blend));
  };
}

/**
 * Maps a step's own progress onto the dissolve.
 *
 * The last slice of each step is spent handing over to the next image, so the
 * change lands while the reader is already moving between two pieces of copy
 * rather than sitting on one.
 */
const DISSOLVE_TAIL = 0.22;

export function blendFor(progress) {
  return Math.max(0, progress - (1 - DISSOLVE_TAIL)) / DISSOLVE_TAIL;
}

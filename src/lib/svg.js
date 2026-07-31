/**
 * Fetches the pre-processed scene SVGs once each and hands back the raw markup
 * so components can inline it and animate individual layers.
 *
 * The files live in /public/graphics and are written by scripts/optimize-assets.mjs.
 */
const cache = new Map();

export const asset = (file) => `${import.meta.env.BASE_URL}graphics/${file}`;

export function loadSvg(file) {
  const url = asset(file);
  if (!cache.has(url)) {
    cache.set(
      url,
      fetch(url).then((response) => {
        if (!response.ok) throw new Error(`Could not load ${url} (${response.status})`);
        return response.text();
      })
    );
  }
  return cache.get(url);
}

/**
 * Waits for every <image> inside an inlined SVG to decode, so the first frame
 * of an animation never lands on a half-painted illustration.
 */
export function svgImagesReady(root) {
  const hrefs = [...root.querySelectorAll('image')]
    .map((node) => node.getAttribute('href') || node.getAttribute('xlink:href'))
    .filter(Boolean);

  return Promise.all(
    hrefs.map(
      (href) =>
        new Promise((resolve) => {
          const probe = new Image();
          probe.onload = probe.onerror = resolve;
          probe.src = href;
        })
    )
  );
}

/**
 * Illustrator nests the organ layers, so a list like ["Brain",
 * "Brain_Fill_Image"] contains both a group and its own children. Animating
 * both would multiply their opacities and produce an uneven fade, so keep only
 * the outermost element of each family.
 */
export function outermost(elements) {
  return elements.filter((el) => !elements.some((other) => other !== el && other.contains(el)));
}

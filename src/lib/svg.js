/**
 * Fetches the pre-processed scene SVGs once each and hands back the raw markup
 * so components can inline it and animate individual layers.
 *
 * The files live in /public/graphics and are written by scripts/optimize-assets.mjs.
 */
const cache = new Map();

/**
 * Where the graphics live.
 *
 * Standalone, that is whatever Vite baked in at build time. As a script embed it
 * cannot be: the story runs inside the publisher's page, so a relative URL would
 * resolve against *their* domain. The embed entry overrides this with the folder
 * its own <script> was served from, which keeps one bundle working from any repo
 * or CDN without a build-time constant to keep in step.
 */
let base = import.meta.env.BASE_URL;

export const setAssetBase = (url) => {
  base = url.endsWith('/') ? url : `${url}/`;
};

export const asset = (file) => `${base}graphics/${file}`;

/**
 * Rewrites the raster references inside a scene SVG to absolute URLs.
 *
 * The pipeline writes them as `graphics/organ-damage/organ-damage-01.webp` —
 * relative, and resolved against the *document*, not against the SVG file, since
 * the scenes inline this markup rather than loading it as an image. On the
 * story's own page those two happen to coincide. Inside a publisher's article
 * they do not: every one of them resolves against the publisher's domain and
 * 404s, which is a scene of broken-image icons.
 *
 * Left alone: `#fragment` references to the SVG's own clip paths, and anything
 * already absolute.
 */
const RELATIVE_HREF = /(\s(?:xlink:)?href=")(?!#|data:|https?:|\/\/)([^"]+)"/g;

function absolutise(markup) {
  const root = new URL(base, window.location.href).href;
  return markup.replace(RELATIVE_HREF, (_match, attribute, path) =>
    `${attribute}${new URL(path, root).href}"`
  );
}

export function loadSvg(file) {
  const url = asset(file);
  if (!cache.has(url)) {
    cache.set(
      url,
      fetch(url).then((response) => {
        if (!response.ok) throw new Error(`Could not load ${url} (${response.status})`);
        return response.text().then(absolutise);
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

/**
 * Build-time asset pipeline.
 *
 * The illustrator-exported SVGs in ./assets-source are ~19 MB because every
 * layer is a base64-inlined PNG. That is unusable inside a CMS iframe, so this
 * script:
 *
 *   1. pulls every embedded raster out of the SVG,
 *   2. downsamples it to a sane device resolution and re-encodes as WebP
 *      (trying lossy + lossless and keeping whichever is smaller),
 *   3. rewrites the SVG to point at the external file,
 *   4. scopes the SVG's <style> block so it cannot leak into the page once the
 *      markup is inlined into the DOM,
 *   5. converts the photo/illustration assets and draws the location pin.
 *
 * Originals in ./assets-source are never modified. Output lands in ./public,
 * which Vite copies to the build root verbatim.
 *
 * Run with: npm run assets
 */
import { mkdir, readFile, writeFile, rm, copyFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

/** Mobile sources that were absent and fell back to their desktop counterpart. */
const missing = [];

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(root, 'assets-source');
const PUB = path.join(root, 'public');

/** Largest pixel dimension we will ship for any single raster layer. */
const MAX_DIM = 2600;
/** Device pixels per SVG user unit we are willing to pay for. */
const DENSITY = 2;

const kb = (n) => `${(n / 1024).toFixed(0)} KB`;

/** Encode a raster buffer as WebP, keeping the smaller of lossy / lossless. */
async function toWebp(buffer, targetWidth) {
  let pipeline = sharp(buffer);
  const meta = await pipeline.metadata();

  if (targetWidth && targetWidth < meta.width) {
    pipeline = pipeline.resize({ width: targetWidth, withoutEnlargement: true });
  }

  const base = await pipeline.toBuffer();
  const [lossy, lossless] = await Promise.all([
    sharp(base).webp({ quality: 88, alphaQuality: 100, effort: 6 }).toBuffer(),
    sharp(base).webp({ lossless: true, effort: 6 }).toBuffer()
  ]);

  return {
    data: lossless.length < lossy.length ? lossless : lossy,
    mode: lossless.length < lossy.length ? 'lossless' : 'lossy',
    from: meta,
    width: targetWidth && targetWidth < meta.width ? targetWidth : meta.width
  };
}

/**
 * Extract every `data:` raster from an SVG into `outDir` and return the
 * rewritten markup.
 */
async function externaliseRasters(svg, { outDir, publicPrefix, slug }) {
  await mkdir(outDir, { recursive: true });

  const imageTag = /<image\b[^>]*?\/?>/g;
  const tags = svg.match(imageTag) ?? [];
  let index = 0;
  let savedFrom = 0;
  let savedTo = 0;

  for (const tag of tags) {
    const dataUri = tag.match(/(?:xlink:)?href="(data:image\/[a-z+]+;base64,([^"]+))"/i);
    if (!dataUri) continue;

    const declaredWidth = Number(tag.match(/\bwidth="([\d.]+)"/)?.[1] ?? 0);
    const buffer = Buffer.from(dataUri[2], 'base64');
    const target = declaredWidth ? Math.min(Math.round(declaredWidth * DENSITY), MAX_DIM) : MAX_DIM;

    const name = `${slug}-${String(++index).padStart(2, '0')}.webp`;
    const out = await toWebp(buffer, target);
    await writeFile(path.join(outDir, name), out.data);

    savedFrom += buffer.length;
    savedTo += out.data.length;

    const rel = `${publicPrefix}/${name}`;
    // Emit both href and xlink:href so the markup survives being inlined into
    // an HTML document by older WebKit as well as modern engines.
    const rewritten = tag
      .replace(/\s(?:xlink:)?href="data:image\/[a-z+]+;base64,[^"]+"/gi, '')
      .replace(/(\s*\/?>)$/, ` href="${rel}" xlink:href="${rel}"$1`);

    svg = svg.replace(tag, rewritten);
    console.log(
      `    ${name.padEnd(18)} ${String(out.from.width).padStart(5)}px -> ${String(out.width).padStart(5)}px  ` +
        `${kb(buffer.length).padStart(9)} -> ${kb(out.data.length).padStart(9)}  (${out.mode})`
    );
  }

  console.log(`    ${'total'.padEnd(18)} ${kb(savedFrom)} -> ${kb(savedTo)}`);
  return svg;
}

/**
 * Illustrator/Affinity write a global <style> block with generic class names
 * (.s0, .cls-1 ...). Once the SVG is inlined into the page those rules become
 * document-wide, so prefix every selector with the host element's id.
 */
function scopeStyles(svg, rootId) {
  return svg.replace(/<style>([\s\S]*?)<\/style>/g, (_, css) => {
    const scoped = css.replace(/(^|\})\s*([^{}@]+)\{/g, (match, brace, selector) => {
      const list = selector
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .map((s) => `#${rootId} ${s}`)
        .join(', ');
      return `${brace}\n\t\t${list} {`;
    });
    return `<style>${scoped}</style>`;
  });
}

/**
 * Give the root <svg> a stable id and make it fluid inside its container.
 *
 * `slice` rather than `meet`: every scene runs full-bleed, so the 16:9 artwork
 * fills the viewport and overflows on the short axis instead of letterboxing.
 * It is the SVG equivalent of `object-fit: cover`, which is what the raster
 * scenes use.
 */
function prepareRoot(svg, rootId, fit = 'slice') {
  return svg.replace(
    /<svg\b([^>]*)>/,
    (_, attrs) =>
      // Any id the exporter already put on the root has to go, not just be
      // appended to: a second id attribute is ignored by the parser, so the
      // element would keep the exporter's name and both the scene's lookups and
      // the scoped <style> rules below would silently miss it. Illustrator
      // writes `id="Layer_1"` on some exports and not others.
      `<svg${attrs.replace(/\s(?:width|height|id)="[^"]*"/g, '')} id="${rootId}" ` +
      `preserveAspectRatio="xMidYMid ${fit}" width="100%" height="100%">`
  );
}

/**
 * @param {object} options
 * @param {'slice'|'meet'} [options.fit] `slice` for full-bleed scenes that must
 *   fill the viewport; `meet` for figures that sit in the flow and have to be
 *   seen whole. Getting this wrong on the tips graphic would crop the outer
 *   tiles right off.
 */
async function buildSvg({ file, slug, rootId, fit = 'slice' }) {
  console.log(`\n  ${file}`);
  let svg = await readFile(path.join(SRC, file), 'utf8');
  svg = await externaliseRasters(svg, {
    outDir: path.join(PUB, 'graphics', slug),
    publicPrefix: `graphics/${slug}`,
    slug
  });
  svg = prepareRoot(svg, rootId, fit);
  svg = scopeStyles(svg, rootId);
  svg = svg.replace(/<\?xml[^>]*\?>\s*/, '');
  // The metro map's station labels are set in Futura, which nobody has on the
  // web. Give it a geometric-sans stack rather than letting it fall to Times.
  svg = svg.replace(/font-family:\s*"Futura"/g, 'font-family: "Futura", "Century Gothic", "Trebuchet MS", sans-serif');

  const dest = path.join(PUB, 'graphics', `${slug}.svg`);
  await writeFile(dest, svg, 'utf8');
  console.log(`    -> public/graphics/${slug}.svg (${kb(Buffer.byteLength(svg))})`);
}

/**
 * Mobile art that has not been delivered yet falls back to its desktop source,
 * so the mobile build works today and picks up the real file the moment it is
 * dropped into assets-source and the pipeline is re-run. Loud on purpose — a
 * silent fallback would ship a 16:9 crop into a 9:16 slot unnoticed.
 */
async function resolveSource(file, fallback) {
  if (existsSync(path.join(SRC, file))) return file;
  if (fallback && existsSync(path.join(SRC, fallback))) {
    missing.push(file);
    return fallback;
  }
  throw new Error(`Missing asset: ${file}`);
}

/**
 * Animated GIF -> animated WebP.
 *
 * The map stamps and the Asia locator are 150- and 41-frame animations; running
 * them through the still-image path would silently flatten them to frame one.
 * `animated: true` on both ends keeps every frame, and WebP costs a fraction of
 * the GIF.
 */
async function buildAnimation({ file, name, width, quality = 80 }) {
  const buffer = await readFile(path.join(SRC, file));
  const meta = await sharp(buffer, { animated: true }).metadata();

  const out = await sharp(buffer, { animated: true })
    .resize({ width, withoutEnlargement: true })
    .webp({ quality, effort: 5 })
    .toBuffer();

  await writeFile(path.join(PUB, 'graphics', name), out);
  console.log(
    `  ${name.padEnd(26)} ${kb(buffer.length).padStart(9)} -> ${kb(out.length).padStart(9)}` +
      `  (${meta.pages} frames)`
  );
}

async function buildPhoto({ file, name, width, quality = 86 }) {
  const buffer = await readFile(path.join(SRC, file));
  const out = await sharp(buffer)
    .resize({ width, withoutEnlargement: true })
    .webp({ quality, alphaQuality: 100, effort: 6 })
    .toBuffer();
  await writeFile(path.join(PUB, 'graphics', name), out);
  console.log(`  ${name.padEnd(26)} ${kb(buffer.length).padStart(9)} -> ${kb(out.length).padStart(9)}`);
}

async function main() {
  await rm(path.join(PUB, 'graphics'), { recursive: true, force: true });
  await mkdir(path.join(PUB, 'graphics'), { recursive: true });

  console.log('Vector scenes');
  await buildSvg({ file: 'Cover_Image.svg', slug: 'cover', rootId: 'cover-svg' });
  await buildSvg({ file: 'Vaishnavi metro map.svg', slug: 'metro-map', rootId: 'metro-svg' });
  await buildSvg({ file: 'Organ Damage.svg', slug: 'organ-damage', rootId: 'organ-svg' });

  // `meet`, not `slice`: the tips graphic is a figure in the flow, and slicing
  // it would crop the outer tiles away.
  await buildSvg({ file: 'cooltips.svg', slug: 'cooltips', rootId: 'tips-svg', fit: 'meet' });

  console.log('\nVector scenes (mobile, 9:16)');
  await buildSvg({ file: 'Cover_Image_mobile.svg', slug: 'cover-mobile', rootId: 'cover-svg' });
  await buildSvg({ file: 'vaishnavi route mobile.svg', slug: 'metro-map-mobile', rootId: 'metro-svg' });
  await buildSvg({ file: 'Organ Damage mobile.svg', slug: 'organ-damage-mobile', rootId: 'organ-svg' });
  await buildSvg({ file: 'cooltipsmobile.svg', slug: 'cooltips-mobile', rootId: 'tips-svg', fit: 'meet' });

  console.log('\nPhotography & illustration');
  await buildPhoto({ file: 'vaishnavi illustration 1.jpg', name: 'vaishnavi-1.webp', width: 1600 });
  await buildPhoto({ file: 'vaishnavi illustration 2.png', name: 'vaishnavi-2.webp', width: 1600 });
  await buildPhoto({ file: 'Fariha.jpg', name: 'fariha.webp', width: 1800 });

  // Full-bleed backdrops for the "who is most affected" scene.
  await buildPhoto({ file: '1.jpg', name: 'affected-1.webp', width: 1800, quality: 80 });
  await buildPhoto({ file: '2.jpg', name: 'affected-2.webp', width: 1800, quality: 80 });
  await buildPhoto({ file: '3.jpg', name: 'affected-3.webp', width: 1800, quality: 80 });

  console.log('\nPhotography & illustration (mobile, 9:16)');
  await buildPhoto({
    file: await resolveSource('vaishnavi illustration 1 mobile.jpg', 'vaishnavi illustration 1.jpg'),
    name: 'vaishnavi-1-mobile.webp',
    width: 1080
  });
  await buildPhoto({
    file: await resolveSource('vaishnavi illustration 2 mobile.png', 'vaishnavi illustration 2.png'),
    name: 'vaishnavi-2-mobile.webp',
    width: 1080
  });
  for (const [n, fallback] of [['1', '1.jpg'], ['2', '2.jpg'], ['3', '3.jpg']]) {
    await buildPhoto({
      file: await resolveSource(`${n} mobile.png`, fallback),
      name: `affected-${n}-mobile.webp`,
      width: 1200,
      quality: 80
    });
  }

  // Interviewee portraits only ever render as ~64px circles, so 256px covers
  // retina with room to spare.
  console.log('\nPortraits (circular, 256px)');
  for (const [file, name] of [
    ['Gautam Menon.jpg', 'menon.webp'],
    ['Dr Rahul Gupta, Cardiologist.jpg', 'gupta.webp'],
    ['Dr Puneet Agarwal, Neurologist.jpg', 'agarwal.webp'],
    ['Dr Chetan Kalal, Hepatologist.jpeg', 'kalal.webp'],
    ['dr-sathyan-s.jpeg', 'sathiyan.webp']
  ]) {
    await buildPhoto({ file, name, width: 256, quality: 88 });
  }

  // Byline portraits render larger than the interviewee circles, so they get
  // more pixels to play with.
  console.log('\nCredits');
  for (const [file, name] of [
    ['Abhishek Anand.png', 'credit-abhishek.webp'],
    ['Kritika Goel.png', 'credit-kritika.webp'],
    ['Shivansh Srivastava.png', 'credit-shivansh.webp']
  ]) {
    await buildPhoto({ file, name, width: 360, quality: 86 });
  }

  // The generated location pin is gone: the strips now carry the animated map
  // stamps instead.
  console.log('\nAnimation');
  // The map stamps are drawn on the strip's own orange, so they sit on the band
  // without a visible edge. Rendered ~110px tall; 240px covers retina.
  await buildAnimation({ file: 'India map.gif', name: 'map-india.webp', width: 240 });
  await buildAnimation({ file: 'Bangladesh map.gif', name: 'map-bangladesh.webp', width: 240 });
  await buildAnimation({ file: 'world-map-asia-highlighted.gif', name: 'asia-map.webp', width: 1440 });

  // The interactive chart ships as a self-contained page. It is copied rather
  // than inlined: it carries `*`, `html` and `body` rules that would leak into
  // the story, and an iframe keeps them where they belong. Same-origin, so the
  // scene can still size the frame exactly.
  console.log('\nEmbedded chart');
  const chart = 'noaa-diverging-annual-bars-embed.html';
  await copyFile(path.join(SRC, chart), path.join(PUB, 'graphics', 'asia-temperature-chart.html'));
  console.log(`  ${'asia-temperature-chart.html'.padEnd(26)} copied verbatim`);

  if (missing.length) {
    console.log(`\n${'!'.repeat(72)}`);
    console.log('Mobile artwork not supplied — fell back to the DESKTOP crop for:');
    for (const file of missing) console.log(`  · ${file}`);
    console.log('Drop these into assets-source/ and re-run `npm run assets`.');
    console.log('!'.repeat(72));
  }

  console.log('\nDone.');
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

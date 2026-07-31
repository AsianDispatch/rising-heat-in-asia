import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import postcss from 'postcss';

/**
 * Builds the story as a single <script> a publisher can paste into an article,
 * the way Vev and similar platforms do. Output: docs/embed.js, one file, no
 * stylesheet to load separately.
 *
 * Run *after* the standalone build, which empties docs/ and copies public/.
 */

/** Every selector the story ships is rewritten to live under this element. */
const SCOPE = '#rising-heat';

/**
 * Confines the story's CSS to its own container.
 *
 * app.css is written for a page the story owns, so it styles bare elements —
 * `h1`, `p`, `a`, `img`, `*`. Injected into a publisher's site as-is, those
 * would restyle their entire page. Prefixing every selector with the container
 * id fixes that, and the id also settles the specificity contest with the
 * theme's own `.entry-content p` rules in the story's favour.
 *
 * `html`, `body` and `:root` map *onto* the container rather than under it:
 * they describe the surface the story is drawn on, which is now this element.
 */
const scopeSelectors = {
  postcssPlugin: 'rising-heat-scope',
  Rule(rule) {
    // Inside @keyframes the "selectors" are offsets (`0%`, `from`), not
    // selectors, and prefixing them yields a stylesheet that silently fails.
    for (let node = rule.parent; node; node = node.parent) {
      if (node.type === 'atrule' && /keyframes$/.test(node.name)) return;
    }

    rule.selectors = rule.selectors.map((selector) => {
      const trimmed = selector.trim();
      if (trimmed === ':root' || trimmed === 'html' || trimmed === 'body') return SCOPE;
      if (trimmed.startsWith(SCOPE)) return trimmed;
      return `${SCOPE} ${trimmed}`;
    });
  }
};

/**
 * Scopes the finished stylesheet, then folds it into the JavaScript.
 *
 * Both happen here, on the emitted bundle, rather than through Vite's `css.
 * postcss` option — and that ordering is the point. Vite runs postcss over
 * Svelte <style> blocks *before* the Svelte compiler sees them, so rewriting
 * selectors there leaves the compiler unable to match them against the
 * component's markup: it reports every one as unused and drops it, silently
 * stripping the components' styling out of the build. By the time a bundle is
 * generated that analysis is long done, and prefixing is safe.
 *
 * Inlining matters because a publisher pasting one <script> tag should not also
 * have to place a <link>, and in most CMSes they cannot.
 */
const scopeAndInlineCss = () => ({
  name: 'rising-heat-css',
  // After Vite's own css-post plugin, which is what emits the stylesheet asset
  // in lib mode. Running before it leaves that file to be written anyway, and a
  // stray .css next to the bundle invites someone to link it by hand.
  enforce: 'post',
  async generateBundle(_options, bundle) {
    let css = '';

    for (const [name, file] of Object.entries(bundle)) {
      if (file.type === 'asset' && name.endsWith('.css')) {
        css += file.source;
        delete bundle[name];
      }
    }

    if (!css) return;

    const scoped = (await postcss([scopeSelectors]).process(css, { from: undefined })).css;

    const entry = Object.values(bundle).find((file) => file.type === 'chunk' && file.isEntry);
    if (!entry) return;

    entry.code =
      `(function(){var d=document;` +
      `if(d.querySelector('style[data-rising-heat]'))return;` +
      `var s=d.createElement('style');` +
      `s.setAttribute('data-rising-heat','');` +
      `s.textContent=${JSON.stringify(scoped)};` +
      `d.head.appendChild(s);})();\n` +
      entry.code;
  }
});

export default defineConfig({
  plugins: [svelte(), scopeAndInlineCss()],
  build: {
    outDir: 'docs',
    // The standalone build already emptied it and copied public/ across.
    emptyOutDir: false,
    lib: {
      entry: 'src/embed.js',
      formats: ['iife'],
      name: 'RisingHeatEmbed',
      fileName: () => 'embed.js'
    }
  }
});

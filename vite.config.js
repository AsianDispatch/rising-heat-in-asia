import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';

export default defineConfig({
  plugins: [svelte()],
  // Relative asset URLs so the build works from any GitHub Pages sub-path
  // (https://<user>.github.io/<repo>/) without knowing the repo name.
  base: './',
  build: {
    // GitHub Pages can serve straight from `main` -> `/docs`, which keeps the
    // whole thing to a single branch with no deploy action.
    outDir: 'docs',
    emptyOutDir: true,
    assetsInlineLimit: 0
  }
});

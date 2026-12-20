import { defineConfig } from 'vite';
import { cpSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

// The GLB models and icons in ./assets are loaded by file name at run time, so Vite never sees them and
// would leave them out of dist/ (the deployed game would then have no weapons, trucks or characters).
// Copy the folder into the build output (merged with Vite's own hashed files in dist/assets).
const copyRuntimeAssets = () => {
  let outDir = 'dist';
  return {
    name: 'copy-runtime-assets',
    apply: 'build',
    configResolved(c) { outDir = c.build.outDir || 'dist'; },
    closeBundle() {
      const from = resolve('assets');
      if (existsSync(from)) cpSync(from, resolve(outDir, 'assets'), { recursive: true });
    },
  };
};

// './' keeps every asset path relative, so the build works under https://USER.github.io/REPO/
export default defineConfig({
  base: './',
  plugins: [copyRuntimeAssets()],
  build: { target: 'es2020', assetsInlineLimit: 0, chunkSizeWarningLimit: 900,
    rollupOptions: { input: { main: 'index.html', game: 'game.html' } } },
});

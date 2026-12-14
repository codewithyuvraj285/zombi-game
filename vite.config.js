import { defineConfig } from 'vite';

// './' keeps every asset path relative, so the build works under https://USER.github.io/REPO/
export default defineConfig({
  base: './',
  build: { target: 'es2020', assetsInlineLimit: 0, chunkSizeWarningLimit: 900,
    rollupOptions: { input: { main: 'index.html', game: 'game.html' } } },
});

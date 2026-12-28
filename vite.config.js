import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

// With the engine checked out beside the game (../madness-engine) and ENGINE=local, it is used from there, to work on both at once.
const beside = fileURLToPath(new URL('../madness-engine/src/', import.meta.url));
const local = process.env.ENGINE === 'local' && existsSync(beside);

export default defineConfig({
  base: './',
  resolve: local ? { alias: [
    { find: /^madness-engine\/(fishing|gfx|people|vehicles)$/, replacement: `${beside}$1/index.js` },
    { find: /^madness-engine\/(.+?)(\.js)?$/, replacement: `${beside}$1.js` },
  ] } : {},
  server: { fs: { allow: ['.', '..'] } },
  build: { target: 'es2022', chunkSizeWarningLimit: 6000, rollupOptions: { input: ['index.html', 'montage.html'] } },
});

import { defineConfig } from 'vite';
import { build } from 'esbuild';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

// virtual:viewer = the stand-alone viewer bundled into one string, for "share as .html"
const viewer = () => ({
  name: 'viewer',
  resolveId: id => (id === 'virtual:viewer' ? '\0viewer' : null),
  async load(id) {
    if (id !== '\0viewer') return;
    const r = await build({ entryPoints: ['src/viewer/viewer.js'], bundle: true, minify: true, format: 'iife', write: false, target: 'es2020', logLevel: 'silent' });
    this.addWatchFile(resolve('src/viewer/viewer.js')); // absolute: vite resolves watch files like imports
    return `export const js = ${JSON.stringify(r.outputFiles[0].text)};\nexport const css = ${JSON.stringify(readFileSync('src/viewer/viewer.css', 'utf8'))};`;
  },
});

export default defineConfig({
  clearScreen: false,
  server: { port: 5173, strictPort: true },
  build: { target: 'es2021', chunkSizeWarningLimit: 2000 },
  plugins: [viewer()],
});

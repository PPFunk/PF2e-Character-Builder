import { defineConfig } from 'vite';
import type { Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

// Each build is stamped with a version (UTC date and time, newest sorts highest), the same style the Windows app uses.
const d = new Date();
const pad = (n: number) => String(n).padStart(2, '0');
const VERSION = `${d.getUTCFullYear()}.${d.getUTCMonth() + 1}.${d.getUTCDate()}.${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}`;

/** Writes version.json next to the page, so the website (iPhone, Mac, Android) can tell when a newer build is out. */
const versionFile = (): Plugin => ({
  name: 'version-file',
  apply: 'build',
  generateBundle() { this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ version: VERSION }) + '\n' }); },
});

// viteSingleFile bundles everything into one HTML file that opens by double-clicking.
export default defineConfig({ plugins: [react(), viteSingleFile(), versionFile()], define: { __APP_VERSION__: JSON.stringify(VERSION) } });

// Builds the class tab preview into one file: npx vite build -c preview/class-tabs/vite.config.ts
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

export default defineConfig({ root: import.meta.dirname, publicDir: false, plugins: [react(), viteSingleFile()], define: { __APP_VERSION__: '"preview"' }, build: { outDir: '/tmp/class-tabs', emptyOutDir: true } });

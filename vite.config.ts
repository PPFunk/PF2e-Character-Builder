import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

// viteSingleFile bundles everything into one HTML file that opens by double-clicking.
export default defineConfig({ plugins: [react(), viteSingleFile()] });

import path from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': path.resolve(import.meta.dirname, 'src') } },
  server: { port: 5173, proxy: { '/api': process.env.API_URL ?? 'http://localhost:4000' } },
  preview: { port: 5173, proxy: { '/api': process.env.API_URL ?? 'http://localhost:4000' } },
  test: { environment: 'jsdom', setupFiles: './src/tests/setup.ts', css: false },
});

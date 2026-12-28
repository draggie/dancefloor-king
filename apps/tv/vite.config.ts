import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  base: '/tv/',
  plugins: [react()],
  // The TV we play on runs Chromium 132 (measured). The styles use color-mix, so older than 111 will not do.
  build: {
    target: 'chrome120',
    chunkSizeWarningLimit: 900,
    rollupOptions: { input: { index: 'index.html', test: 'test.html' } },
  },
  server: {
    host: true,
    port: 5173,
    strictPort: true,
    proxy: { '/socket.io': { target: 'http://localhost:3000', ws: true }, '/api': 'http://localhost:3000' },
  },
});

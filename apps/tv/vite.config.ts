import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  base: '/tv/',
  plugins: [react()],
  // webOS 24 (Chromium 108) is the oldest engine this TV generation shipped with.
  build: {
    target: 'chrome108',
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

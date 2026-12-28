import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  build: { target: ['chrome100', 'safari15'] },
  server: {
    host: true,
    port: 5174,
    strictPort: true,
    proxy: { '/socket.io': { target: 'http://localhost:3000', ws: true } },
  },
});

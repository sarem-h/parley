import path from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src/client'),
      '@shared': path.resolve(__dirname, 'src/shared'),
    },
  },
  server: {
    host: '0.0.0.0',
    port: 7001,
    proxy: {
      '/api': {
        target: 'http://localhost:7003',
        changeOrigin: true,
      },
      '/socket.io': {
        target: 'http://localhost:7003',
        ws: true,
        changeOrigin: true,
      },
    },
  },
});
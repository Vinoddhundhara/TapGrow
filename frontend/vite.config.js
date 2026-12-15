import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5174,
    strictPort: false,   // auto-increment if busy
    host: '0.0.0.0',    // allow phone access on same WiFi
    allowedHosts: 'all',
    proxy: {
      '/api':     { target: 'http://localhost:5000', changeOrigin: true },
      '/health':  { target: 'http://localhost:5000', changeOrigin: true },
      '/uploads': { target: 'http://localhost:5000', changeOrigin: true },
    },
  },
});

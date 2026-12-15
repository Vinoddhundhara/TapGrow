import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const BACKEND = process.env.BACKEND_URL || 'http://localhost:5050';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5174,
    strictPort: false,   // auto-increment if busy
    host: '0.0.0.0',    // allow phone access on same WiFi
    proxy: {
      '/api':     { target: BACKEND, changeOrigin: true },
      '/health':  { target: BACKEND, changeOrigin: true },
      '/uploads': { target: BACKEND, changeOrigin: true },
    },
  },
});

import { defineConfig } from 'vite';

export default defineConfig({
  root: '.',
  server: {
    port: 5173,
    open: false,
    host: '127.0.0.1',
    fs: {
      allow: ['..']
    }
  },
  optimizeDeps: {
    include: ['three']
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true
  }
});

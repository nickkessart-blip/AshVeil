import { defineConfig } from 'vite';

export default defineConfig({
  root: '.',
  publicDir: '../shared',
  server: {
    port: 5174,
    open: false,
    host: '127.0.0.1',
    fs: {
      // Разрешаем импорт /schema/hero.schema.json из корня репозитория
      allow: ['..']
    }
  },
  build: { outDir: 'dist', emptyOutDir: true }
});

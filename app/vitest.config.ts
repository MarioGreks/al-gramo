import path from 'node:path';
import { defineConfig } from 'vitest/config';

// Pruebas unitarias de la lógica pura (src/lib). No participan en el bundle de Expo.
export default defineConfig({
  resolve: {
    alias: { '@': path.resolve(__dirname, 'src') },
  },
  test: {
    include: ['src/lib/**/*.test.ts'],
    environment: 'node',
  },
});

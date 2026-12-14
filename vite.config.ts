import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Relative base so the build works from any repository subpath (e.g. GitHub Pages).
export default defineConfig({
  base: './',
  plugins: [react()],
  build: { assetsInlineLimit: 0, sourcemap: false },
  test: {
    include: ['tests/unit/**/*.test.ts'],
    environment: 'node',
  },
} as never);

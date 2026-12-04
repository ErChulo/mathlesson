import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  build: {
    manifest: true,
  },
  test: {
    css: true,
    environment: 'jsdom',
    setupFiles: 'src/test/setup.ts',
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/test/**', 'src/**/*.test.{ts,tsx}', 'src/main.tsx', 'src/**/*.d.ts'],
      reporter: ['text', 'text-summary', 'json-summary'],
      // Floors = Math.floor of coverage measured on 2026-12-04 (Node 22 and 26 identical:
      // statements 90.18, branches 71.45, functions 87.58, lines 90.18). Raise only; never lower.
      thresholds: {
        statements: 90,
        branches: 71,
        functions: 87,
        lines: 90,
      },
    },
  },
});

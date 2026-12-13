import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { defineConfig } from 'vitest/config';
import { webResponseHeaders } from './tools/build/csp.mjs';
import { chunkMapPlugin } from './tools/build/chunk-map-plugin.mjs';
import { cspPlugin } from './tools/build/csp-plugin.mjs';
import { mathliveLocationPlugin } from './tools/build/mathlive-location-plugin.mjs';
import { noticesPlugin } from './tools/build/notices-plugin.mjs';

// Two delivery targets from one source tree (ADR-0012), each with its CSP (ADR-0015).
//   vite build                 -> web target, dist/, CSP sent by vercel.json
//   vite build --mode offline  -> one self-contained dist-offline/index.html, CSP in <meta>
export default defineConfig(({ mode }) => {
  const offline = mode === 'offline';

  return {
    // noticesPlugin: third-party license notices in both targets (ADR-0014).
    plugins: offline
      ? [react(), mathliveLocationPlugin(), viteSingleFile(), noticesPlugin('offline'), cspPlugin('offline')]
      : [react(), mathliveLocationPlugin(), chunkMapPlugin(), noticesPlugin('web'), cspPlugin('web')],
    build: offline
      ? { outDir: 'dist-offline', manifest: false, chunkSizeWarningLimit: 16 * 1024 }
      : {
          outDir: 'dist',
          manifest: true,
          // Vite writes each lazy chunk's dependencies into the entry chunk, which every new chunk grows.
          // Only stylesheets are kept: a chunk cannot ask for those itself. Scripts it imports still load.
          modulePreload: { resolveDependencies: (_file: string, deps: string[]) => deps.filter((dep) => dep.endsWith('.css')) },
          // One KaTeX chunk: lesson math (with auto-render) and Mermaid share it (perf-budget.json).
          rollupOptions: {
            output: {
              manualChunks: (id: string) => (/node_modules\/katex\/|renderers\/katex\/katexRuntime/.test(id) ? 'katex' : undefined),
            },
          },
        },
    // vite preview serves T1 in the e2e tests (gate G4) with the vercel.json headers.
    preview: { headers: webResponseHeaders() },
    test: {
      css: true,
      environment: 'jsdom',
      setupFiles: 'src/test/setup.ts',
      // The app tests load lazy chunks; under coverage a long one can pass the 5 s default.
      testTimeout: 20_000,
      include: ['src/**/*.test.{ts,tsx}'],
      coverage: {
        provider: 'v8',
        include: ['src/**/*.{ts,tsx}'],
        exclude: ['src/test/**', 'src/**/*.test.{ts,tsx}', 'src/main.tsx', 'src/**/*.d.ts'],
        reporter: ['text', 'text-summary', 'json-summary'],
        // Floors = Math.floor of coverage measured on 2026-12-04, gate G4 (Node 22 and 26 identical:
        // statements 90.61, branches 73.4, functions 88.05, lines 90.61). Raise only; never lower.
        thresholds: {
          statements: 90,
          branches: 73,
          functions: 88,
          lines: 90,
        },
      },
    },
  };
});

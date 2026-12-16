import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  checkBudget,
  checkBudgetLog,
  classifyChunk,
  HEAVY_RENDERER_PACKAGES,
  initialChunks,
  packageOf,
} from '../../tools/analysis/bundle-budget.mjs';

// Gate G6: the budget logic behind `npm run bundle:report` (docs/testing/perf-budget.md).

const KiB = 1024;

type Chunk = {
  file: string;
  name: string;
  isEntry: boolean;
  imports: string[];
  dynamicImports: string[];
  packages: string[];
  bytes: number;
  gzipBytes: number;
};

const chunk = (over: Partial<Chunk> & { file: string }): Chunk => ({
  name: over.file.replace(/\.js$/, ''),
  isEntry: false,
  imports: [],
  dynamicImports: [],
  packages: [],
  bytes: 10 * KiB,
  gzipBytes: 4 * KiB,
  ...over,
});

const limit = (maxBytes: number, maxGzipBytes: number) => ({ maxBytes, maxGzipBytes });

const budget = {
  web: {
    chunks: {
      entry: limit(300 * KiB, 100 * KiB),
      plotly: limit(1100 * KiB, 400 * KiB),
      katex: limit(300 * KiB, 80 * KiB),
      mermaidCore: limit(700 * KiB, 170 * KiB),
      mathlive: limit(850 * KiB, 240 * KiB),
      jsxgraph: limit(1100 * KiB, 300 * KiB),
      nerdamer: limit(800 * KiB, 220 * KiB),
      mathjs: limit(800 * KiB, 220 * KiB),
      other: limit(700 * KiB, 160 * KiB),
    },
    initialGzipBytes: 110 * KiB,
  },
  offline: { totalBytes: 6000 * KiB, totalGzipBytes: 2200 * KiB },
  runtime: { firstHeadingMedianMs: 2000 },
};

const goodChunks = (): Chunk[] => [
  chunk({ file: 'index.js', isEntry: true, imports: ['shared.js'], dynamicImports: ['katex.js', 'plotly.js', 'mermaid.core.js'], packages: ['react', 'react-dom'], bytes: 200 * KiB, gzipBytes: 60 * KiB }),
  chunk({ file: 'shared.js', packages: ['scheduler'] }),
  chunk({ file: 'katex.js', name: 'katexRuntime', packages: ['katex'], bytes: 260 * KiB, gzipBytes: 70 * KiB }),
  chunk({ file: 'plotly.js', name: 'plotly-basic.min', packages: ['plotly.js-basic-dist-min'], bytes: 1000 * KiB, gzipBytes: 330 * KiB }),
  chunk({ file: 'mermaid.core.js', name: 'mermaid.core', packages: ['mermaid', 'dompurify'], dynamicImports: ['flow.js'], bytes: 640 * KiB, gzipBytes: 155 * KiB }),
  chunk({ file: 'flow.js', name: 'flowDiagram', packages: ['mermaid'] }),
  chunk({ file: 'mathlive.js', name: 'mathliveRuntime', packages: ['mathlive'], bytes: 800 * KiB, gzipBytes: 220 * KiB }),
  chunk({ file: 'jsxgraph.js', name: 'jsxgraphRuntime', packages: ['jsxgraph'], bytes: 1000 * KiB, gzipBytes: 260 * KiB }),
  chunk({ file: 'nerdamer.js', name: 'bundle', packages: ['nerdamer'], bytes: 700 * KiB, gzipBytes: 200 * KiB }),
  chunk({ file: 'mathjs.js', name: 'index', packages: ['mathjs'], bytes: 700 * KiB, gzipBytes: 200 * KiB }),
];

const offline = { bytes: 5000 * KiB, gzipBytes: 2000 * KiB };

describe('bundle budget (G6)', () => {
  it('reads the package name from a module id, scoped or not', () => {
    expect(packageOf('/x/node_modules/katex/dist/katex.mjs')).toBe('katex');
    expect(packageOf('/x/node_modules/@braintree/sanitize-url/dist/index.js')).toBe('@braintree/sanitize-url');
    expect(packageOf('/x/node_modules/.pnpm/a/node_modules/mermaid/dist/x.js')).toBe('mermaid');
    expect(packageOf('/x/src/app/App.tsx')).toBeNull();
  });

  it('the initial load is the entry plus its static imports, not its dynamic imports', () => {
    expect(initialChunks(goodChunks()).map((c: Chunk) => c.file).sort()).toEqual(['index.js', 'shared.js']);
  });

  it('classifies chunks by the heavy package they hold', () => {
    const [entry, shared, katex, plotly, mermaid, flow, mathlive, jsxgraph, nerdamer, mathjs] = goodChunks();
    expect([entry, shared, katex, plotly, mermaid, flow, mathlive, jsxgraph, nerdamer, mathjs].map(classifyChunk)).toEqual([
      'entry',
      'other',
      'katex',
      'plotly',
      'mermaidCore',
      'other',
      'mathlive',
      'jsxgraph',
      'nerdamer',
      'mathjs',
    ]);
  });

  it('passes a build inside every limit', () => {
    expect(checkBudget({ chunks: goodChunks(), offline, budget })).toEqual([]);
  });

  it.each(HEAVY_RENDERER_PACKAGES)('fails when %s is in the initial load', (name: string) => {
    const chunks = goodChunks();
    chunks[0].packages.push(name);
    expect(checkBudget({ chunks, offline, budget }).join('\n')).toContain(`${name} is in the initial load`);
  });

  it('fails when a heavy renderer chunk is a static import of the entry', () => {
    const chunks = goodChunks();
    chunks[0].imports.push('katex.js');
    expect(checkBudget({ chunks, offline, budget }).join('\n')).toContain('katex is in the initial load');
  });

  it('fails a chunk over its minified or its gzip limit', () => {
    const chunks = goodChunks();
    chunks[3].bytes = 1101 * KiB;
    chunks[4].gzipBytes = 171 * KiB;
    const failures = checkBudget({ chunks, offline, budget }).join('\n');
    expect(failures).toContain('plotly.js: 1101.0 KiB > plotly limit 1100.0 KiB');
    expect(failures).toContain('mermaid.core.js: 171.0 KiB gzip > mermaidCore limit 170.0 KiB gzip');
  });

  it('fails any other lazy chunk over the other limit, so no chunk is unbudgeted', () => {
    const chunks = goodChunks();
    chunks[5].bytes = 701 * KiB;
    expect(checkBudget({ chunks, offline, budget }).join('\n')).toContain('flow.js: 701.0 KiB > other limit');
  });

  it('fails when the initial load total is over its gzip limit', () => {
    const chunks = goodChunks();
    chunks[1].gzipBytes = 60 * KiB;
    expect(checkBudget({ chunks, offline, budget }).join('\n')).toContain('initial load: 120.0 KiB gzip > limit 110.0 KiB gzip');
  });

  it('fails when the T2 offline file is over its total limits', () => {
    const failures = checkBudget({ chunks: goodChunks(), offline: { bytes: 6001 * KiB, gzipBytes: 2201 * KiB }, budget }).join('\n');
    expect(failures).toContain('T2 dist-offline/index.html: 6001.0 KiB > limit 6000.0 KiB');
    expect(failures).toContain('T2 dist-offline/index.html: 2201.0 KiB gzip > limit 2200.0 KiB gzip');
  });

  it('fails when two chunks claim the same named budget', () => {
    const chunks = goodChunks();
    chunks.push(chunk({ file: 'plotly2.js', packages: ['plotly.js-basic-dist-min'] }));
    expect(checkBudget({ chunks, offline, budget }).join('\n')).toContain('more than one plotly chunk');
  });
});

describe('budget log: every limit change has a written reason (G6)', () => {
  const entry = (key: string, from: number | null, to: number, reason = 'CI run 1') => ({ date: '2026-12-04', key, from, to, reason });
  const small = { web: { chunks: { entry: limit(100, 50) }, initialGzipBytes: 60 }, offline: { totalBytes: 10, totalGzipBytes: 5 }, runtime: { firstHeadingMedianMs: 900 } };
  const fullLog = () => [
    entry('web.chunks.entry.maxBytes', null, 100),
    entry('web.chunks.entry.maxGzipBytes', null, 50),
    entry('web.initialGzipBytes', null, 60),
    entry('offline.totalBytes', null, 10),
    entry('offline.totalGzipBytes', null, 5),
    entry('runtime.firstHeadingMedianMs', null, 900),
  ];

  it('accepts a log whose last entry per limit equals the limit', () => {
    expect(checkBudgetLog({ ...small, log: fullLog() })).toEqual([]);
  });

  it('rejects a limit raised in place with no log entry', () => {
    const raised = { ...small, offline: { totalBytes: 11, totalGzipBytes: 5 }, log: fullLog() };
    expect(checkBudgetLog(raised).join('\n')).toContain('offline.totalBytes is 11 but its last log entry says 10');
  });

  it('rejects a limit with no log entry at all', () => {
    expect(checkBudgetLog({ ...small, log: fullLog().slice(1) }).join('\n')).toContain('web.chunks.entry.maxBytes has no log entry');
  });

  it('rejects an entry with an empty reason, a bad date, or a broken from/to chain', () => {
    const log = [...fullLog(), { ...entry('offline.totalBytes', 9, 10, ' '), date: '04/12/2026' }];
    const failures = checkBudgetLog({ ...small, log }).join('\n');
    expect(failures).toContain('needs a reason');
    expect(failures).toContain('needs a YYYY-MM-DD date');
    expect(failures).toContain('offline.totalBytes: entry from 9 does not follow the previous value 10');
  });

  it('the real perf-budget.json passes its own log check', () => {
    const real = JSON.parse(readFileSync(join(process.cwd(), 'perf-budget.json'), 'utf8'));
    expect(checkBudgetLog(real)).toEqual([]);
  });

  it('the real perf-budget.json stays inside the audit G6 ceilings (entry < 250 KB, Plotly < 400 KB gzip)', () => {
    const real = JSON.parse(readFileSync(join(process.cwd(), 'perf-budget.json'), 'utf8'));
    expect(real.web.chunks.entry.maxGzipBytes).toBeLessThan(250_000);
    expect(real.web.chunks.plotly.maxGzipBytes).toBeLessThan(400_000);
  });
});

// ADR-0037: the frame's copy of JSXGraph is text, beside the chunk the app itself draws with.
describe('the sandbox copy of JSXGraph', () => {
  it('has its own limit, apart from the app chunk', () => {
    const copy = { file: 'jsxgraphcore.js', name: 'jsxgraphcore', isEntry: false, imports: [], dynamicImports: [], packages: ['jsxgraph'], bytes: 1, gzipBytes: 1 };
    expect(classifyChunk(copy)).toBe('jsxgraphFrame');
  });

  it('budgets the math.js chunk on its own (ADR-0023)', () => {
    expect(classifyChunk(chunk({ file: 'index-math.js', name: 'index', packages: ['mathjs', 'decimal.js'], bytes: KiB, gzipBytes: KiB }))).toBe('mathjs');
    expect(HEAVY_RENDERER_PACKAGES).toContain('mathjs');
  });
});

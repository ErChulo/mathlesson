// Gate G6: the budget rules behind `npm run bundle:report` (docs/testing/perf-budget.md).
// Pure functions: report-renderer-bundles.mjs reads the files and sizes; src/perf/bundleBudget.test.ts
// tests these rules with small fixtures.

/** Renderer packages that must never be in the initial load of T1. */
export const HEAVY_RENDERER_PACKAGES = ['katex', 'mermaid', 'plotly.js-basic-dist-min', 'mathlive', 'jsxgraph', 'nerdamer', 'mathjs'];

/** Named chunk budgets that must each match exactly one lazy chunk. */
const NAMED_LAZY = { katex: 'katex', plotly: 'plotly.js-basic-dist-min', mermaidCore: 'mermaid', mathlive: 'mathlive', jsxgraph: 'jsxgraph', nerdamer: 'nerdamer', mathjs: 'mathjs' };

const KiB = 1024;
const fmt = (bytes) => `${(bytes / KiB).toFixed(1)} KiB`;

/** npm package name of a module id, or null for app code. Handles scoped and nested packages. */
export function packageOf(id) {
  const match = /.*[\\/]node_modules[\\/]((?:@[^\\/]+[\\/])?[^\\/]+)/.exec(id);
  return match ? match[1].replace('\\', '/') : null;
}

/** The entry chunk plus every chunk it reaches through static imports. */
export function initialChunks(chunks) {
  const byFile = new Map(chunks.map((chunk) => [chunk.file, chunk]));
  const seen = new Set();
  const queue = chunks.filter((chunk) => chunk.isEntry).map((chunk) => chunk.file);
  while (queue.length) {
    const file = queue.shift();
    if (seen.has(file) || !byFile.has(file)) continue;
    seen.add(file);
    queue.push(...byFile.get(file).imports);
  }
  return chunks.filter((chunk) => seen.has(chunk.file));
}

/** Which limit in perf-budget.json web.chunks applies to a chunk. */
export function classifyChunk(chunk) {
  if (chunk.isEntry) return 'entry';
  if (chunk.packages.includes(NAMED_LAZY.plotly)) return 'plotly';
  // The text of JSXGraph that the sandboxed frame is sent (ADR-0037), not the app's own chunk.
  if (chunk.name === 'jsxgraphcore') return 'jsxgraphFrame';
  if (chunk.packages.includes(NAMED_LAZY.jsxgraph)) return 'jsxgraph';
  if (chunk.packages.includes(NAMED_LAZY.nerdamer)) return 'nerdamer';
  if (chunk.packages.includes(NAMED_LAZY.mathjs)) return 'mathjs';
  // Before katex: the MathLive chunk also imports KaTeX's stylesheet.
  if (chunk.packages.includes(NAMED_LAZY.mathlive)) return 'mathlive';
  if (chunk.packages.includes(NAMED_LAZY.katex)) return 'katex';
  if (chunk.name === 'mermaid.core' && chunk.packages.includes(NAMED_LAZY.mermaidCore)) return 'mermaidCore';
  return 'other';
}

/**
 * @param {{ chunks: Array<{file: string, name: string, isEntry: boolean, imports: string[], dynamicImports: string[], packages: string[], bytes: number, gzipBytes: number}>,
 *           offline: { bytes: number, gzipBytes: number }, budget: any }} input
 * @returns {string[]} one line per breach; empty when the build is inside every limit
 */
export function checkBudget({ chunks, offline, budget }) {
  const failures = [];
  const limits = budget.web.chunks;

  const initial = initialChunks(chunks);
  for (const name of HEAVY_RENDERER_PACKAGES) {
    for (const chunk of initial) {
      if (chunk.packages.includes(name)) failures.push(`${name} is in the initial load (${chunk.file}); it must load through import().`);
    }
  }

  const byCategory = new Map();
  for (const chunk of chunks) {
    const category = classifyChunk(chunk);
    byCategory.set(category, [...(byCategory.get(category) ?? []), chunk]);
    const limit = limits[category];
    if (!limit) {
      failures.push(`${chunk.file}: no "${category}" limit in perf-budget.json web.chunks.`);
      continue;
    }
    if (chunk.bytes > limit.maxBytes) failures.push(`${chunk.file}: ${fmt(chunk.bytes)} > ${category} limit ${fmt(limit.maxBytes)}`);
    if (chunk.gzipBytes > limit.maxGzipBytes) {
      failures.push(`${chunk.file}: ${fmt(chunk.gzipBytes)} gzip > ${category} limit ${fmt(limit.maxGzipBytes)} gzip`);
    }
  }

  for (const category of ['entry', ...Object.keys(NAMED_LAZY)]) {
    const found = byCategory.get(category) ?? [];
    if (found.length === 0) failures.push(`no ${category} chunk found in the build.`);
    if (found.length > 1) failures.push(`more than one ${category} chunk: ${found.map((chunk) => chunk.file).join(', ')}`);
  }

  const initialGzip = initial.reduce((sum, chunk) => sum + chunk.gzipBytes, 0);
  if (initialGzip > budget.web.initialGzipBytes) {
    failures.push(`initial load: ${fmt(initialGzip)} gzip > limit ${fmt(budget.web.initialGzipBytes)} gzip`);
  }

  const t2 = 'T2 dist-offline/index.html';
  if (offline.bytes > budget.offline.totalBytes) failures.push(`${t2}: ${fmt(offline.bytes)} > limit ${fmt(budget.offline.totalBytes)}`);
  if (offline.gzipBytes > budget.offline.totalGzipBytes) {
    failures.push(`${t2}: ${fmt(offline.gzipBytes)} gzip > limit ${fmt(budget.offline.totalGzipBytes)} gzip`);
  }

  return failures;
}

/** Dotted paths of every numeric limit in the budget, outside `log`. */
export function limitPaths(budget, prefix = '') {
  return Object.entries(budget).flatMap(([key, value]) => {
    if (!prefix && (key === 'log' || key === '$comment')) return [];
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof value === 'number') return [path];
    if (value && typeof value === 'object' && !Array.isArray(value)) return limitPaths(value, path);
    return [];
  });
}

const valueAt = (budget, path) => path.split('.').reduce((node, key) => node?.[key], budget);

/**
 * Every limit change is written down: each limit's log entries chain from -> to, each has a date and a
 * reason, and the last one equals the limit. Changing a number without a log entry fails.
 */
export function checkBudgetLog(budget) {
  const failures = [];
  const paths = limitPaths(budget);
  const last = new Map();

  for (const [index, entry] of (budget.log ?? []).entries()) {
    const at = `log[${index}] (${entry.key})`;
    if (!paths.includes(entry.key)) failures.push(`${at}: unknown limit key.`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(entry.date ?? '')) failures.push(`${at} needs a YYYY-MM-DD date.`);
    if (typeof entry.reason !== 'string' || !entry.reason.trim()) failures.push(`${at} needs a reason.`);
    const previous = last.has(entry.key) ? last.get(entry.key) : null;
    if (entry.from !== previous) failures.push(`${entry.key}: entry from ${entry.from} does not follow the previous value ${previous}`);
    last.set(entry.key, entry.to);
  }

  for (const path of paths) {
    if (!last.has(path)) failures.push(`${path} has no log entry.`);
    else if (last.get(path) !== valueAt(budget, path)) {
      failures.push(`${path} is ${valueAt(budget, path)} but its last log entry says ${last.get(path)}`);
    }
  }

  return failures;
}

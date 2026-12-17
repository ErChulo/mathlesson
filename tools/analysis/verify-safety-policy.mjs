#!/usr/bin/env node
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, extname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { lintCsp } from './csp-lint.mjs';
import { lintCssTokens, TOKENS_FILE } from './css-token-lint.mjs';

// An alternative root can be passed for testing the guard itself.
const root = process.argv[2]
  ? resolve(process.argv[2])
  : dirname(dirname(dirname(fileURLToPath(import.meta.url))));
const sourceRoot = join(root, 'src');
const sourceExtensions = new Set(['.js', '.jsx', '.ts', '.tsx']);
const failures = [];

// Files that may inject markup: their input is sanitized (SVG, Mermaid), produced by KaTeX with
// trust disabled, or is the lesson's own HTML, shown as written (ADR-0038).
const htmlInjectionAllowlist = new Set([
  'src/components/lesson/prepareSection.ts',
  'src/renderers/katex/katexAdapter.ts',
  'src/renderers/mermaid/mermaidAdapter.ts',
  'src/renderers/svg/svgAdapter.ts',
]);

// The modules that run lesson JavaScript in the page, as v4.9.22 did (ADR-0038).
const runsLessonCode = new Set(['src/scripts/native.ts', 'src/renderers/plotly/library.ts', 'src/explore/exploration.ts', 'src/components/lesson/GeometryBlock.tsx']);

// Browser storage key names live in these modules (audit E1; the second holds v4.9.22's, ADR-0036).
const storageKeyModule = new Set(['src/app/storageKeys.ts', 'src/app/legacyKeys.ts']);

function rel(path) {
  return relative(root, path).replaceAll('\\', '/');
}

function listFiles(dir) {
  if (!existsSync(dir)) return [];

  const entries = readdirSync(dir, { withFileTypes: true });
  const files = [];

  for (const entry of entries) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === '__tests__') continue;
      files.push(...listFiles(path));
      continue;
    }

    if (entry.isFile()) files.push(path);
  }

  return files;
}

function isProductionSource(path) {
  if (!sourceExtensions.has(extname(path))) return false;
  return !/\.(test|spec)\.[cm]?[jt]sx?$/.test(path);
}

const rules = [
  {
    label: 'Do not serialize renderer source into data-source-* attributes. Use data-source-id only.',
    pattern: /data-source-(?!id\b)[a-z0-9-]+/gi,
  },
  {
    label: 'Do not write source blobs into element.dataset.*Source fields.',
    pattern: /\bdataset\s*(?:\.\s*[A-Za-z_$][\w$]*Source\b|\[\s*['"][^'"]*Source['"]\s*\])/g,
  },
  {
    label: 'Do not expose serialized source keys on DOM nodes.',
    pattern: /\b(?:rendererSourceKey|data-renderer-source-key)\b/g,
  },
  {
    label: 'Do not execute lesson-authored strings with Function constructors or eval.',
    pattern: /\b(?:new\s+Function|Function\s*\(|eval\s*\()/g,
    allow: runsLessonCode,
  },
  {
    label: "Mermaid securityLevel 'loose' is forbidden.",
    pattern: /securityLevel\s*:\s*['"`]loose['"`]/g,
  },
  {
    label: 'HTML injection is allowed only in allowlisted adapters that receive sanitized output.',
    // Assigning an empty string (clearing a container) is always fine.
    pattern: /\.(?:inner|outer)HTML\s*\+?=(?!=)(?!\s*(?:''|""|``)\s*;)|\binsertAdjacentHTML\s*\(|\bdangerouslySetInnerHTML\b/g,
    allow: htmlInjectionAllowlist,
  },
  {
    label: 'Storage key literals belong in src/app/storageKeys.ts.',
    // Any ml_/mlr_ literal, or any literal passed straight to a storage accessor.
    pattern: /['"`]mlr?_|\b(?:getItem|setItem|removeItem)\s*\(\s*['"`]|\b(?:localStorage|sessionStorage)\s*(?:\?\.)?\[\s*['"`]/g,
    allow: storageKeyModule,
  },
];

for (const file of listFiles(sourceRoot).filter(isProductionSource)) {
  const text = readFileSync(file, 'utf8');
  const lines = text.split('\n');

  for (const [index, line] of lines.entries()) {
    for (const rule of rules) {
      if (rule.allow?.has(rel(file))) continue;
      rule.pattern.lastIndex = 0;
      if (rule.pattern.test(line)) {
        failures.push(`${rel(file)}:${index + 1}: ${rule.label}`);
      }
    }
  }
}

// CSP (ADR-0015): no 'unsafe-eval', no wildcard or scheme sources, 'unsafe-inline'
// only in style-src, and the 'none' directives present. Checks the policy module,
// the header vercel.json sends, and any CSP meta tag in the source index.html.
const cspSources = [];
const policyModule = join(root, 'tools/build/csp.mjs');
const vercelConfig = join(root, 'vercel.json');
const isRepository = !process.argv[2];

if (existsSync(policyModule)) {
  const { cspHeader } = await import(pathToFileURL(policyModule).href);
  const placeholderHash = `sha256-${'A'.repeat(43)}=`;
  cspSources.push(['tools/build/csp.mjs (web)', cspHeader('web')]);
  cspSources.push(['tools/build/csp.mjs (offline)', cspHeader('offline', { scriptHashes: [placeholderHash] })]);
} else if (isRepository) {
  failures.push('tools/build/csp.mjs: missing. The CSP policy module is required (ADR-0015).');
}

if (existsSync(vercelConfig)) {
  const config = JSON.parse(readFileSync(vercelConfig, 'utf8'));
  for (const rule of config.headers ?? []) {
    for (const header of rule.headers ?? []) {
      if (/^content-security-policy(-report-only)?$/i.test(header.key)) cspSources.push([`vercel.json ${rule.source}`, header.value]);
    }
  }
} else if (isRepository) {
  failures.push('vercel.json: missing. The web target sends its CSP from vercel.json (ADR-0015).');
}

const sourceIndex = join(root, 'index.html');
if (existsSync(sourceIndex)) {
  const metas = readFileSync(sourceIndex, 'utf8').matchAll(/<meta\s+http-equiv=["']Content-Security-Policy["']\s+content="([^"]*)"/gi);
  for (const match of metas) cspSources.push(['index.html <meta>', match[1]]);
}

for (const [label, csp] of cspSources) {
  for (const problem of lintCsp(csp)) failures.push(`${label}: ${problem}`);
}

// Design tokens (gate G5, ADR-0016): component CSS uses tokens only, and tokens.css holds
// plain hex colors with the same names for dark and light.
const cssFiles = listFiles(sourceRoot).filter((path) => extname(path) === '.css');
if (isRepository && !cssFiles.some((path) => rel(path) === TOKENS_FILE)) {
  failures.push(`${TOKENS_FILE}: missing. Design tokens live in one file (ADR-0016).`);
}
failures.push(...lintCssTokens(cssFiles.map((path) => [rel(path), readFileSync(path, 'utf8')])));

if (failures.length) {
  console.error('Safety policy verification failed:');
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}

console.log('Safety policy verification passed.');

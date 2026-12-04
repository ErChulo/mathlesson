#!/usr/bin/env node
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, extname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// An alternative root can be passed for testing the guard itself.
const root = process.argv[2]
  ? resolve(process.argv[2])
  : dirname(dirname(dirname(fileURLToPath(import.meta.url))));
const sourceRoot = join(root, 'src');
const sourceExtensions = new Set(['.js', '.jsx', '.ts', '.tsx']);
const failures = [];

// Files that may inject markup: their input is sanitized (SVG, Mermaid) or
// produced by KaTeX with trust disabled.
const htmlInjectionAllowlist = new Set([
  'src/renderers/katex/katexAdapter.ts',
  'src/renderers/mermaid/mermaidAdapter.ts',
  'src/renderers/svg/svgAdapter.ts',
]);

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

if (failures.length) {
  console.error('Safety policy verification failed:');
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}

console.log('Safety policy verification passed.');

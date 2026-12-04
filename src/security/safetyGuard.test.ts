import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';

const guard = resolve(process.cwd(), 'tools/analysis/verify-safety-policy.mjs');
const roots: string[] = [];

function runGuard(file: string, text: string) {
  const root = mkdtempSync(join(tmpdir(), 'guard-'));
  roots.push(root);
  mkdirSync(dirname(join(root, file)), { recursive: true });
  writeFileSync(join(root, file), text);
  return spawnSync(process.execPath, [guard, root], { encoding: 'utf8' });
}

afterAll(() => roots.forEach((root) => rmSync(root, { recursive: true, force: true })));

describe('safety policy guard', () => {
  it('rejects Mermaid securityLevel loose', () => {
    expect(runGuard('src/x.ts', "export const c = { securityLevel: 'loose' };\n").status).toBe(1);
  });

  it.each(['el.innerHTML = markup;', 'el.outerHTML = markup;', "el.insertAdjacentHTML('beforeend', markup);"])(
    'rejects HTML injection outside the allowlist: %s',
    (line) => {
      expect(runGuard('src/x.ts', `${line}\n`).status).toBe(1);
    },
  );

  it('allows clearing, and injection in an allowlisted adapter', () => {
    expect(runGuard('src/x.ts', "el.innerHTML = '';\n").status).toBe(0);
    expect(runGuard('src/renderers/svg/svgAdapter.ts', 'el.innerHTML = markup;\n').status).toBe(0);
  });
});

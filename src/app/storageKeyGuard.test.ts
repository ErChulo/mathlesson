import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';

const guard = resolve(process.cwd(), 'tools/analysis/verify-safety-policy.mjs');
const roots: string[] = [];

function runGuard(file: string, text: string) {
  const root = mkdtempSync(join(tmpdir(), 'guard-keys-'));
  roots.push(root);
  mkdirSync(dirname(join(root, file)), { recursive: true });
  writeFileSync(join(root, file), text);
  return spawnSync(process.execPath, [guard, root], { encoding: 'utf8' });
}

afterAll(() => roots.forEach((root) => rmSync(root, { recursive: true, force: true })));

describe('safety policy guard: storage keys (E1)', () => {
  it.each([
    "localStorage.getItem('theme');",
    'window.localStorage.setItem("anything", value);',
    'storage.removeItem(`panel_${id}`);',
    "localStorage['theme'] = value;",
    "const key = 'ml_lesson';",
    "const key = 'mlr_lesson';",
    'const key = `mlr_section_${id}`;',
  ])('rejects a key literal outside the key module: %s', (line) => {
    const result = runGuard('src/x.ts', `${line}\n`);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('src/x.ts:1');
  });

  it('allows literals in the key module and named keys elsewhere', () => {
    expect(runGuard('src/app/storageKeys.ts', "export const lesson = 'mlr_lesson';\n").status).toBe(0);
    expect(runGuard('src/x.ts', 'storage.getItem(storageKeys.lesson);\n').status).toBe(0);
  });
});

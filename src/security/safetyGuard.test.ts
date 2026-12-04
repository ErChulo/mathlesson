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

describe('safety policy guard: CSP (ADR-0015)', () => {
  const good =
    "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; media-src 'self' data:; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-src 'none'; frame-ancestors 'none'";

  const vercel = (csp: string) =>
    JSON.stringify({ headers: [{ source: '/(.*)', headers: [{ key: 'Content-Security-Policy', value: csp }] }] });

  it('accepts the approved web policy', () => {
    expect(runGuard('vercel.json', vercel(good)).status).toBe(0);
  });

  it.each([
    ['unsafe-eval in script-src', good.replace("script-src 'self'", "script-src 'self' 'unsafe-eval'")],
    ['wasm-unsafe-eval', good.replace("script-src 'self'", "script-src 'self' 'wasm-unsafe-eval'")],
    ['wildcard script source', good.replace("script-src 'self'", 'script-src *')],
    ['wildcard image source', good.replace("img-src 'self' data:", 'img-src *')],
    ['wildcard host', good.replace("connect-src 'none'", 'connect-src https://*.example.com')],
    ['bare https: scheme', good.replace("script-src 'self'", "script-src 'self' https:")],
    ['bare blob: scheme', good.replace("img-src 'self' data:", "img-src 'self' blob:")],
    ['host source', good.replace("font-src 'self' data:", 'font-src https://fonts.example.com')],
    ['unsafe-inline in script-src', good.replace("script-src 'self'", "script-src 'self' 'unsafe-inline'")],
    ['unsafe-hashes', good.replace("style-src 'self' 'unsafe-inline'", "style-src 'self' 'unsafe-hashes'")],
    ['data: in script-src', good.replace("script-src 'self'", "script-src 'self' data:")],
    ['default-src not none', good.replace("default-src 'none'", "default-src 'self'")],
    ['object-src missing', good.replace("object-src 'none'; ", '')],
    ['base-uri missing', good.replace("base-uri 'none'; ", '')],
  ])('rejects a vercel.json CSP with %s', (_name, csp) => {
    expect(csp).not.toBe(good);
    const result = runGuard('vercel.json', vercel(csp));
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('vercel.json');
  });

  it("rejects 'unsafe-eval' added to the policy module", () => {
    const module = `export const cspHeader = () => ${JSON.stringify(good.replace("script-src 'self'", "script-src 'self' 'unsafe-eval'"))};\n`;
    const result = runGuard('tools/build/csp.mjs', module);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("'unsafe-eval' is forbidden");
  });

  it('rejects a CSP meta tag with a wildcard in the source index.html', () => {
    const html = `<meta http-equiv="Content-Security-Policy" content="${good.replace("script-src 'self'", 'script-src *')}">\n`;
    expect(runGuard('index.html', html).status).toBe(1);
  });
});

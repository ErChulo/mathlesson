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
    "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https: http:; font-src 'self' data:; media-src 'self' data: https:; connect-src https: http:; object-src 'none'; base-uri 'none'; form-action https: http:; frame-src https: http:; frame-ancestors 'none'";

  const vercel = (csp: string) =>
    JSON.stringify({ headers: [{ source: '/(.*)', headers: [{ key: 'Content-Security-Policy', value: csp }] }] });

  it('accepts the approved web policy', () => {
    expect(runGuard('vercel.json', vercel(good)).status).toBe(0);
  });

  it('accepts inline handlers, for lesson HTML (ADR-0038), but no inline script', () => {
    expect(runGuard('vercel.json', vercel(good.replace("script-src 'self'", "script-src 'self'; script-src-attr 'unsafe-inline'"))).status).toBe(0);
  });

  it.each([
    ['unsafe-eval in style-src', good.replace("style-src 'self'", "style-src 'self' 'unsafe-eval'")],
    ['wasm-unsafe-eval', good.replace("script-src 'self'", "script-src 'self' 'wasm-unsafe-eval'")],
    ['wildcard script source', good.replace("script-src 'self'", 'script-src *')],
    ['wildcard image source', good.replace("img-src 'self' data:", 'img-src *')],
    ['wildcard host', good.replace('connect-src https: http:', 'connect-src https://*.example.com')],
    ['https: for fonts', good.replace("font-src 'self' data:", "font-src 'self' data: https:")],
    ['https: for objects', good.replace("object-src 'none'", 'object-src https:')],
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

  // ADR-0038: lesson JavaScript needs it for scripts, and nowhere else.
  it("accepts 'unsafe-eval' in script-src", () => {
    expect(runGuard('vercel.json', vercel(good.replace("script-src 'self'", "script-src 'self' 'unsafe-eval'"))).status).toBe(0);
  });

  it.each([
    ['src/scripts/native.ts', 0],
    ['src/explore/exploration.ts', 0],
    ['src/app/App.tsx', 1],
  ])('allows eval in %s only if it runs lesson code', (file, status) => {
    expect(runGuard(file, "export const run = (code) => eval(code);\n").status).toBe(status);
  });

  it("rejects 'unsafe-eval' outside script-src in the policy module", () => {
    const module = `export const cspHeader = () => ${JSON.stringify(good.replace("style-src 'self'", "style-src 'self' 'unsafe-eval'"))};\n`;
    const result = runGuard('tools/build/csp.mjs', module);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("'unsafe-eval' is forbidden");
  });

  it('rejects a CSP meta tag with a wildcard in the source index.html', () => {
    const html = `<meta http-equiv="Content-Security-Policy" content="${good.replace("script-src 'self'", 'script-src *')}">\n`;
    expect(runGuard('index.html', html).status).toBe(1);
  });
});

describe('safety policy guard: design tokens (gate G5, ADR-0016)', () => {
  const tokens = (dark: string, light: string) => `:root,\n:root[data-theme='dark'] {\n${dark}\n}\n\n:root[data-theme='light'] {\n${light}\n}\n`;
  const goodTokens = tokens('  --color-text: #e6edf3;\n  --shadow-lg: 0 1px 2px #00000059;', '  --color-text: #111827;\n  --shadow-lg: 0 1px 2px #0f172a24;');

  function runCss(component: string, tokenText = goodTokens) {
    const root = mkdtempSync(join(tmpdir(), 'guard-'));
    roots.push(root);
    mkdirSync(join(root, 'src/styles'), { recursive: true });
    writeFileSync(join(root, 'src/styles/tokens.css'), tokenText);
    writeFileSync(join(root, 'src/styles/app.css'), component);
    return spawnSync(process.execPath, [guard, root], { encoding: 'utf8' });
  }

  it('accepts component CSS built from tokens only', () => {
    const css = '.a {\n  color: var(--color-text);\n  padding: var(--space-2) var(--space-3);\n  margin: 0 auto;\n  transition: transform var(--motion-duration-base) var(--motion-easing-standard);\n}\n@media (max-width: 780px) {\n  .a { inset: 0; }\n}\n';
    const defined = goodTokens.replace(':root,', ':root { --space-2: 0.5rem; --space-3: 0.75rem; --motion-duration-base: 180ms; --motion-easing-standard: ease; }\n:root,');
    const result = runCss(css, defined);
    expect(result.stderr).toBe('');
    expect(result.status).toBe(0);
  });

  it.each([
    ['a hex color', '.a { color: #fff; }'],
    ['an rgb() color', '.a { background: rgb(0 0 0 / 55%); }'],
    ['a color-mix()', '.a { background: color-mix(in srgb, var(--color-text) 10%, transparent); }'],
    ['a named color', '.a { border-color: white; }'],
    ['a literal rem padding', '.a { padding: 1rem; }'],
    ['a literal font size', '.a { font-size: clamp(1rem, 2vw, 2rem); }'],
    ['a literal radius', '.a { border-radius: 999px; }'],
    ['a literal shadow', '.a { box-shadow: 0 2px 4px var(--color-text); }'],
    ['a literal transition duration', '.a { transition: transform 180ms ease; }'],
    ['a literal z-index', '.a { z-index: 40; }'],
    ['a literal font family', '.a { font-family: system-ui, sans-serif; }'],
  ])('rejects component CSS with %s', (_name, css) => {
    const result = runCss(css);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('src/styles/app.css');
  });

  it('rejects a var() reference to a token that tokens.css does not define', () => {
    const result = runCss('.a { color: var(--color-txet); }');
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('--color-txet');
  });

  it('rejects a light color token that the dark block does not define', () => {
    const text = tokens('  --color-text: #e6edf3;', '  --color-text: #111827;\n  --color-accent: #0369a1;');
    const result = runCss('.a { color: var(--color-text); }', text);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('--color-accent');
  });

  it.each([
    ['color-mix()', 'color-mix(in srgb, #ffffff 10%, #000000)'],
    ['oklch()', 'oklch(70% 0.1 200)'],
    ['hsl()', 'hsl(200 50% 50%)'],
    ['a named color', 'white'],
    ['a var() reference', 'var(--color-other)'],
  ])('rejects a color token whose value is %s (renderers must parse it)', (_name, value) => {
    const text = tokens(`  --color-text: ${value};`, '  --color-text: #111827;');
    const result = runCss('.a { color: var(--color-text); }', text);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('src/styles/tokens.css');
  });
});

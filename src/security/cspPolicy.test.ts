import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { lintCsp } from '../../tools/analysis/csp-lint.mjs';
import { readVercelCsp } from '../../tools/build/csp-plugin.mjs';
import { cspHeader, webResponseHeaders, hashInlineScripts, injectOfflineCsp, readMetaCsp, verifyBuiltHtml, parseCsp } from '../../tools/build/csp.mjs';

const root = process.cwd();

const expectedWeb =
  "default-src 'none'; script-src 'self' 'unsafe-eval'; script-src-attr 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https: http:; font-src 'self' data:; " +
  "media-src 'self' data: https:; connect-src https: http:; object-src 'none'; base-uri 'none'; form-action https: http:; frame-src https: http:; frame-ancestors 'none'";

const expectedOffline = (hashes: string[]) =>
  `default-src 'none'; script-src ${hashes.map((h) => `'${h}'`).join(' ')} 'unsafe-eval'; script-src-attr 'unsafe-inline'; style-src 'unsafe-inline'; img-src 'self' data: https: http:; ` +
  "font-src 'self' data:; media-src 'self' data: https:; connect-src https: http:; object-src 'none'; base-uri 'none'; form-action https: http:; frame-src https: http:";

const page = (body: string) => `<!doctype html>\n<html>\n  <head>\n    <meta charset="UTF-8" />\n    <title>t</title>\n    ${body}\n  </head>\n  <body></body>\n</html>\n`;

function readBuilt(path: string) {
  const full = join(root, path);
  if (!existsSync(full)) throw new Error(`${path} is missing: run npm run build before the tests (npm run check does).`);
  return readFileSync(full, 'utf8');
}

describe('CSP policy (ADR-0015)', () => {
  // ADR-0042: the app and its libraries are bundled. Only pictures, media, data and pages may come from the web.
  it.each(['web', 'offline'] as const)('%s: scripts, styles and fonts can never be loaded from the web (ADR-0042)', (target) => {
    const policy = new Map(parseCsp(cspHeader(target, target === 'offline' ? { scriptHashes: ['sha256-AAAA'] } : undefined)));
    for (const name of ['script-src', 'style-src', 'font-src', 'object-src', 'base-uri']) {
      for (const source of policy.get(name) ?? []) expect(source, `${target} ${name}`).not.toMatch(/^(https?:|\*|\/\/)/);
    }
    expect(policy.get('default-src')).toEqual(["'none'"]);
  });

  it('web policy is the approved header', () => {
    expect(cspHeader('web')).toBe(expectedWeb);
  });

  it('offline policy lists script hashes and no frame-ancestors (ignored in meta)', () => {
    const hash = `sha256-${'A'.repeat(43)}=`;
    expect(cspHeader('offline', { scriptHashes: [hash] })).toBe(expectedOffline([hash]));
    expect(cspHeader('offline', { scriptHashes: [hash] })).not.toContain('frame-ancestors');
  });

  it('offline policy without a script hash is refused', () => {
    expect(() => cspHeader('offline')).toThrow(/at least one inline script hash/);
  });

  // ADR-0038: lesson JavaScript runs in the page.
  it("both policies allow 'unsafe-eval' for scripts only, and pass the guard lint", () => {
    for (const csp of [cspHeader('web'), cspHeader('offline', { scriptHashes: [`sha256-${'A'.repeat(43)}=`] })]) {
      expect(parseCsp(csp).filter(([, sources]) => sources.includes("'unsafe-eval'")).map(([name]) => name)).toEqual(['script-src']);
      expect(lintCsp(csp)).toEqual([]);
    }
  });

  it('hashes the exact inline script text (sha256, base64)', () => {
    const code = 'console.log("hi")';
    const expected = `sha256-${createHash('sha256').update(code).digest('base64')}`;
    expect(hashInlineScripts(page(`<script type="module">${code}</script><script src="/x.js"></script>`))).toEqual([expected]);
  });

  it('injects the meta tag after <meta charset> and the result verifies', () => {
    const html = injectOfflineCsp(page('<script type="module">run()</script>'));
    expect(readMetaCsp(html)).toEqual([expectedOffline(hashInlineScripts(html))]);
    expect(html.indexOf('Content-Security-Policy')).toBeLessThan(html.indexOf('<script'));
    expect(verifyBuiltHtml(html, 'offline')).toEqual([]);
  });

  it('negative: an inline script added after hashing has no hash and fails verification', () => {
    const html = injectOfflineCsp(page('<script type="module">run()</script>')).replace('</body>', '<script>alert(1)</script></body>');
    expect(verifyBuiltHtml(html, 'offline').join('\n')).toMatch(/has no matching hash in script-src/);
  });

  it('negative: offline HTML rejects external scripts, inline handlers and a late meta tag', () => {
    const external = injectOfflineCsp(page('<script type="module">run()</script><script src="https://cdn.example/x.js"></script>'));
    expect(verifyBuiltHtml(external, 'offline').join('\n')).toMatch(/must not load external scripts/);

    const handler = injectOfflineCsp(page('<script type="module">run()</script>')).replace('<body>', '<body onload="x()">');
    expect(verifyBuiltHtml(handler, 'offline').join('\n')).toMatch(/inline event handler/);

    const meta = readMetaCsp(injectOfflineCsp(page('<script type="module">run()</script>')))[0];
    const late = page(`<script type="module">run()</script><meta http-equiv="Content-Security-Policy" content="${meta}" />`);
    expect(verifyBuiltHtml(late, 'offline').join('\n')).toMatch(/must come before every script/);
  });

  it('negative: web HTML rejects inline scripts and meta policies', () => {
    expect(verifyBuiltHtml(page('<script>x()</script>'), 'web').join('\n')).toMatch(/must not contain inline <script>/);
    expect(verifyBuiltHtml(page(`<meta http-equiv="Content-Security-Policy" content="${expectedWeb}" />`), 'web').join('\n')).toMatch(/HTTP header/);
  });
});

describe('built targets carry the expected CSP', () => {
  it('T1 web: vercel.json and vite preview (e2e target) send exactly webResponseHeaders()', () => {
    const vercel = JSON.parse(readFileSync(join(root, 'vercel.json'), 'utf8')) as {
      headers: Array<{ source: string; headers: Array<{ key: string; value: string }> }>;
    };
    const all = vercel.headers.find((rule) => rule.source === '/(.*)')!.headers;

    expect(Object.fromEntries(all.map(({ key, value }) => [key, value]))).toEqual(webResponseHeaders());
    expect(webResponseHeaders()['Content-Security-Policy']).toBe(cspHeader('web'));
    expect(readFileSync(join(root, 'vite.config.ts'), 'utf8')).toMatch(/preview:\s*\{\s*headers:\s*webResponseHeaders\(\)\s*\}/);
  });

  it('T1 web: vercel.json sends the policy and dist/index.html has no inline script', () => {
    expect(readVercelCsp(root)).toBe(expectedWeb);
    const html = readBuilt('dist/index.html');
    expect(verifyBuiltHtml(html, 'web')).toEqual([]);
    expect(html).toMatch(/<script type="module" crossorigin src="\/assets\/index-[\w-]+\.js"><\/script>/);
  });

  it('T2 offline: dist-offline/index.html has the expected meta and hashes every inline script', () => {
    const html = readBuilt('dist-offline/index.html');
    const hashes = hashInlineScripts(html);
    expect(hashes.length).toBeGreaterThan(0);
    expect(readMetaCsp(html)).toEqual([expectedOffline(hashes)]);
    expect(verifyBuiltHtml(html, 'offline')).toEqual([]);
  });

  it.each(['dist/index.html', 'dist-offline/index.html'])(
    'U8: %s declares a data: favicon (allowed by img-src data:), so no browser asks for /favicon.ico',
    (path) => {
      const html = readBuilt(path);
      const icons = [...html.matchAll(/<link\b[^>]*\brel="icon"[^>]*>/g)].map((match) => match[0]);
      expect(icons).toHaveLength(1);
      expect(icons[0]).toMatch(/\bhref="data:image\/svg\+xml,/);
      expect(verifyBuiltHtml(html, path.startsWith('dist-offline') ? 'offline' : 'web')).toEqual([]);
    },
  );
});

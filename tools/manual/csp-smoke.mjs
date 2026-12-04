#!/usr/bin/env node
// Manual CSP smoke test (ADR-0015). Not run in CI.
//
//   npm run build && npm run csp:smoke
//
// Loads both delivery targets in headless Chrome and counts CSP violations:
//   T1 web:     dist/ served with the exact headers from vercel.json
//   T2 offline: dist-offline/index.html opened from file://
// For each target it loads the real app and a fixture (tools/manual/csp-smoke/)
// built with the same Vite config and CSP step. The fixture renders KaTeX, every
// Mermaid diagram type the adapter allows, Plotly and SVG.
// Violations are taken from securitypolicyviolation events and the DevTools console.
// Negative test: an injected inline <script> with no hash must be blocked.
// Exit code 1 on any unexpected violation, incomplete render or unblocked script.
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'vite';

const root = dirname(dirname(dirname(fileURLToPath(import.meta.url))));
const fixtureRoot = join(root, 'tools/manual/csp-smoke');
const work = mkdtempSync(join(tmpdir(), 'csp-smoke-'));
const cleanups = [() => rmSync(work, { recursive: true, force: true })];

function findChrome() {
  const candidates = [process.env.CHROME, '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'];
  const found = candidates.find((path) => path && existsSync(path));
  if (!found) throw new Error('Chrome not found. Set CHROME=/path/to/chrome.');
  return found;
}

async function buildFixture(mode, outDir) {
  await build({
    configFile: join(root, 'vite.config.ts'),
    mode,
    root: fixtureRoot,
    logLevel: 'warn',
    build: { outDir, emptyOutDir: true, manifest: false },
  });
}

// Static server that mirrors vercel.json headers for every route.
function serve(dir) {
  const vercel = JSON.parse(readFileSync(join(root, 'vercel.json'), 'utf8'));
  const headers = Object.fromEntries(vercel.headers.find((rule) => rule.source === '/(.*)').headers.map((h) => [h.key, h.value]));
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.svg': 'image/svg+xml', '.json': 'application/json' };
  const server = createServer((req, res) => {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    let file = resolve(dir, `.${path}`);
    if (!file.startsWith(dir)) return res.writeHead(403).end();
    if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
    if (!existsSync(file)) return res.writeHead(404, headers).end('not found');
    res.writeHead(200, { ...headers, 'Content-Type': types[extname(file)] ?? 'application/octet-stream' });
    res.end(readFileSync(file));
  });
  return new Promise((ok) => server.listen(0, '127.0.0.1', () => {
    cleanups.push(() => server.close());
    ok(`http://127.0.0.1:${server.address().port}/`);
  }));
}

async function launchChrome() {
  const profile = join(work, 'profile');
  const chrome = spawn(findChrome(), ['--headless=new', '--no-first-run', '--no-default-browser-check', '--disable-gpu', '--disable-extensions', '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank'], { stdio: 'ignore' });
  cleanups.unshift(() => chrome.kill());
  const portFile = join(profile, 'DevToolsActivePort');
  for (let i = 0; i < 100 && !existsSync(portFile); i++) await new Promise((r) => setTimeout(r, 100));
  const port = readFileSync(portFile, 'utf8').split('\n')[0];
  const version = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json();
  return { port, version: version.Browser };
}

class Page {
  static async open(port) {
    const target = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json();
    const page = new Page(new WebSocket(target.webSocketDebuggerUrl));
    await new Promise((ok, fail) => { page.ws.onopen = ok; page.ws.onerror = fail; });
    return page;
  }

  constructor(ws) {
    this.ws = ws;
    this.id = 0;
    this.pending = new Map();
    this.console = [];
    this.errors = [];
    ws.onmessage = ({ data }) => {
      const msg = JSON.parse(data);
      if (msg.id && this.pending.has(msg.id)) {
        const { ok, fail } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        return msg.error ? fail(new Error(msg.error.message)) : ok(msg.result);
      }
      if (msg.method === 'Log.entryAdded') this.console.push(msg.params.entry.text);
      if (msg.method === 'Runtime.consoleAPICalled') this.console.push(msg.params.args.map((a) => a.value ?? a.description ?? '').join(' '));
      if (msg.method === 'Runtime.exceptionThrown') this.errors.push(msg.params.exceptionDetails.exception?.description ?? msg.params.exceptionDetails.text);
    };
  }

  send(method, params = {}) {
    const id = ++this.id;
    this.ws.send(JSON.stringify({ id, method, params }));
    return new Promise((ok, fail) => this.pending.set(id, { ok, fail }));
  }

  async eval(expression) {
    const { result } = await this.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    return result.value;
  }

  close() {
    this.ws.close();
  }
}

// DevTools-injected script: exempt from the page CSP, runs before page scripts.
const listener = `
  window.__csp = [];
  document.addEventListener('securitypolicyviolation', (e) => window.__csp.push({
    directive: e.effectiveDirective, blocked: e.blockedURI, sample: e.sample, source: (e.sourceFile || '').split('/').pop() + ':' + e.lineNumber,
  }));`;

const cspConsole = (text) => /Content Security Policy|Content-Security-Policy/i.test(text);

async function check(port, label, url, { fixture }) {
  const page = await Page.open(port);
  await page.send('Page.enable');
  await page.send('Runtime.enable');
  await page.send('Log.enable');
  await page.send('Page.addScriptToEvaluateOnNewDocument', { source: listener });
  await page.send('Page.navigate', { url });

  let render = null;
  const deadline = Date.now() + 60_000;
  while (Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, 500));
    if (fixture) {
      render = await page.eval('window.__smokeDone ?? null');
      if (render) break;
    } else if (await page.eval("document.readyState === 'complete' && document.querySelector('#root')?.children.length > 0")) {
      await new Promise((r) => setTimeout(r, 5_000)); // let lazy renderers settle
      render = { app: true };
      break;
    }
  }

  const violations = (await page.eval('window.__csp')) ?? [];
  const consoleCsp = page.console.filter(cspConsole);

  // Negative test: inject an inline script with no hash. It must not run.
  await page.eval("(() => { const s = document.createElement('script'); s.textContent = 'window.__cspProbe = 1'; document.body.append(s); })()");
  await new Promise((r) => setTimeout(r, 300));
  const probeRan = (await page.eval('window.__cspProbe')) === 1;
  const after = (await page.eval('window.__csp')) ?? [];
  const negative = after.slice(violations.length);
  // The blocked probe must also reach the console: this proves console capture works.
  const negativeConsole = page.console.filter(cspConsole).length - consoleCsp.length;
  page.close();

  const blocked = !probeRan && negative.length === 1 && negative[0].directive === 'script-src-elem' && negativeConsole >= 1;
  const renderOk = fixture ? Boolean(render?.complete) && render.diagnostics === 0 : Boolean(render);
  return { label, url, render, violations, consoleCsp, pageErrors: page.errors, blocked, negative, negativeConsole, ok: violations.length === 0 && consoleCsp.length === 0 && blocked && renderOk };
}

async function main() {
  for (const [dir, cmd] of [['dist/index.html', 'build:web'], ['dist-offline/index.html', 'build:offline']]) {
    if (!existsSync(join(root, dir))) throw new Error(`Missing ${dir}. Run npm run ${cmd} first.`);
  }

  const fixtureWeb = join(work, 'fixture-web');
  const fixtureOffline = join(work, 'fixture-offline');
  console.log('Building fixtures with the web and offline configs...');
  await buildFixture('production', fixtureWeb);
  await buildFixture('offline', fixtureOffline);

  const appWebUrl = await serve(join(root, 'dist'));
  const fixtureWebUrl = await serve(fixtureWeb);
  const { port, version } = await launchChrome();
  console.log(`Chrome: ${version}`);

  const runs = [
    ['T1 web     app', appWebUrl, false],
    ['T1 web     fixture', fixtureWebUrl, true],
    ['T2 offline app', pathToFileURL(join(root, 'dist-offline/index.html')).href, false],
    ['T2 offline fixture', pathToFileURL(join(fixtureOffline, 'index.html')).href, true],
  ];

  const results = [];
  for (const [label, url, fixture] of runs) results.push(await check(port, label, url, { fixture }));

  console.log('\ntarget               violations  console-csp  inline-script-blocked  render');
  for (const r of results) {
    const render = r.render?.app ? 'app mounted' : r.render ? `katex=${r.render.katex} mermaid=${r.render.mermaid}/${r.render.expectedMermaid} plotly=${r.render.plotly} svg=${r.render.svg} diagnostics=${r.render.diagnostics}` : 'TIMEOUT';
    console.log(`${r.label.padEnd(20)} ${String(r.violations.length).padEnd(11)} ${String(r.consoleCsp.length).padEnd(12)} ${String(r.blocked).padEnd(22)} ${render}`);
  }
  for (const r of results) {
    if (r.ok) continue;
    console.log(`\n${r.label} details:`, JSON.stringify({ violations: r.violations.slice(0, 20), consoleCsp: r.consoleCsp.slice(0, 10), negative: r.negative, pageErrors: r.pageErrors.slice(0, 5) }, null, 2));
  }

  const ok = results.every((r) => r.ok);
  console.log(ok ? '\nCSP smoke passed: 0 violations, inline script blocked in every target.' : '\nCSP smoke FAILED.');
  return ok;
}

main()
  .then((ok) => { process.exitCode = ok ? 0 : 1; })
  .catch((error) => { console.error(error); process.exitCode = 1; })
  .finally(() => cleanups.forEach((fn) => { try { fn(); } catch { /* ignore */ } }));

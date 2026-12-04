// Vite plugin: applies and verifies the CSP after a build (ADR-0015).
// offline: hash every inline script, inject the <meta> policy, then verify.
// web:     verify that no inline script exists and that vercel.json sends the policy.
// Any problem throws, so the build fails.
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { cspHeader, injectOfflineCsp, verifyBuiltHtml } from './csp.mjs';

/** Header value that vercel.json sends for every route, or null. */
export function readVercelCsp(root) {
  const path = join(root, 'vercel.json');
  if (!existsSync(path)) return null;
  const config = JSON.parse(readFileSync(path, 'utf8'));
  for (const rule of config.headers ?? []) {
    if (rule.source !== '/(.*)') continue;
    const header = rule.headers?.find((h) => h.key.toLowerCase() === 'content-security-policy');
    if (header) return header.value;
  }
  return null;
}

/**
 * @param {'web' | 'offline'} target
 * @param {{ root?: string }} [options]
 */
export function cspPlugin(target, { root = process.cwd() } = {}) {
  let outDir = '';

  return {
    name: `mathlesson-csp-${target}`,
    apply: 'build',
    enforce: 'post',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir);
    },
    closeBundle: {
      order: 'post',
      handler() {
        const htmlFiles = readdirSync(outDir).filter((name) => name.endsWith('.html'));
        if (htmlFiles.length === 0) throw new Error(`CSP: no HTML output in ${outDir}.`);

        const problems = [];
        for (const name of htmlFiles) {
          const path = join(outDir, name);
          let html = readFileSync(path, 'utf8');
          if (target === 'offline') {
            html = injectOfflineCsp(html);
            writeFileSync(path, html);
          }
          problems.push(...verifyBuiltHtml(html, target).map((problem) => `${name}: ${problem}`));
        }

        if (target === 'web') {
          const sent = readVercelCsp(root);
          if (sent !== cspHeader('web')) {
            problems.push('vercel.json: the Content-Security-Policy header for "/(.*)" does not equal cspHeader(\'web\') in tools/build/csp.mjs.');
          }
        }

        if (problems.length) throw new Error(`CSP verification failed (${target}):\n- ${problems.join('\n- ')}`);
      },
    },
  };
}

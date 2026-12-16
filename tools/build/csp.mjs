// Content-Security-Policy for both delivery targets (ADR-0012, ADR-0015).
// This module is the single source of truth: vite.config.ts injects the offline
// meta tag from it, vercel.json must match it, and the safety guard lints it.
import { createHash } from 'node:crypto';
// The one script of the sandboxed frame for lesson JavaScript (ADR-0037).
import boot from '../../src/sandbox/boot.json' with { type: 'json' };

/** @typedef {'web' | 'offline'} CspTarget */

const shared = [
  ['default-src', ["'none'"]],
  // script-src is filled in per target.
  ['script-src', []],
  // 'unsafe-inline' is required by Mermaid and Plotly runtime styles; see ADR-0015.
  ['style-src', ["'unsafe-inline'"]],
  ['img-src', ["'self'", 'data:']],
  ['font-src', ["'self'", 'data:']],
  // https: is for narration kept on another website (ADR-0035).
  ['media-src', ["'self'", 'data:', 'https:']],
  ['connect-src', ["'none'"]],
  ['object-src', ["'none'"]],
  ['base-uri', ["'none'"]],
  ['form-action', ["'none'"]],
  ['frame-src', ["'none'"]],
];

/**
 * @param {CspTarget} target
 * @param {{ scriptHashes?: string[] }} [options]
 * @returns {Array<[string, string[]]>}
 */
export function cspDirectives(target, { scriptHashes = [] } = {}) {
  if (target !== 'web' && target !== 'offline') throw new Error(`Unknown CSP target: ${target}`);

  const directives = shared.map(([name, sources]) => [name, [...sources]]);
  const get = (name) => directives.find(([n]) => n === name)[1];

  // ADR-0037: lesson JavaScript runs in a sandboxed frame, which inherits this policy. 'unsafe-eval'
  // is what lets it run there; the app's own source never evaluates text (the safety guard).
  const frame = [`'${sha256Source(boot.script)}'`, "'unsafe-eval'"];
  if (target === 'web') {
    get('script-src').push("'self'", ...frame);
    get('style-src').unshift("'self'");
    // frame-ancestors is ignored in a <meta> policy, so only the header carries it.
    directives.push(['frame-ancestors', ["'none'"]]);
  } else {
    if (scriptHashes.length === 0) throw new Error('Offline CSP needs at least one inline script hash.');
    get('script-src').push(...scriptHashes.map((hash) => `'${hash}'`), ...frame);
  }

  return directives;
}

/** @param {Array<[string, string[]]>} directives */
export function serializeCsp(directives) {
  return directives.map(([name, sources]) => [name, ...sources].join(' ')).join('; ');
}

/**
 * @param {CspTarget} target
 * @param {{ scriptHashes?: string[] }} [options]
 */
export function cspHeader(target, options) {
  return serializeCsp(cspDirectives(target, options));
}

/**
 * Every response header of the web target: vercel.json must send exactly these, and
 * `vite preview` (the T1 target of the e2e tests, gate G4) sends them too.
 * @returns {Record<string, string>}
 */
export function webResponseHeaders() {
  return {
    'Content-Security-Policy': cspHeader('web'),
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
  };
}

/** @param {string} csp */
export function parseCsp(csp) {
  return csp
    .split(';')
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const [name, ...sources] = part.split(/\s+/);
      return [name.toLowerCase(), sources];
    });
}

const scriptPattern = /<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi;
const srcAttribute = /\ssrc\s*=/i;

/** Inline scripts in document order. Text is exactly what the HTML parser hands to CSP. */
export function findScripts(html) {
  return [...html.matchAll(scriptPattern)].map((match) => ({
    attributes: match[1],
    text: match[2],
    inline: !srcAttribute.test(match[1]),
  }));
}

/** @param {string} text */
export function sha256Source(text) {
  return `sha256-${createHash('sha256').update(text, 'utf8').digest('base64')}`;
}

/** @param {string} html */
export function hashInlineScripts(html) {
  return findScripts(html)
    .filter((script) => script.inline)
    .map((script) => sha256Source(script.text));
}

const metaPattern = /<meta\s+http-equiv=["']Content-Security-Policy["']\s+content="([^"]*)"\s*\/?>/gi;

/** @param {string} html */
export function readMetaCsp(html) {
  return [...html.matchAll(metaPattern)].map((match) => match[1]);
}

/**
 * Put the offline CSP meta tag right after <meta charset>, before any script or style.
 * @param {string} html
 */
export function injectOfflineCsp(html) {
  if (readMetaCsp(html).length) throw new Error('HTML already has a CSP meta tag.');
  const meta = `<meta http-equiv="Content-Security-Policy" content="${cspHeader('offline', { scriptHashes: hashInlineScripts(html) })}" />`;
  const charset = /<meta\s+charset=["']?[\w-]+["']?\s*\/?>/i;
  if (!charset.test(html)) throw new Error('HTML has no <meta charset>; cannot place the CSP meta tag.');
  return html.replace(charset, (tag) => `${tag}\n    ${meta}`);
}

// Strip script and style bodies so JS/CSS text is not mistaken for markup.
function markupOnly(html) {
  return html.replace(scriptPattern, '<script$1></script>').replace(/<style\b([^>]*)>[\s\S]*?<\/style\s*>/gi, '<style$1></style>');
}

/**
 * Check a built index.html against its target policy. Returns a list of problems.
 * @param {string} html
 * @param {CspTarget} target
 */
export function verifyBuiltHtml(html, target) {
  const problems = [];
  const scripts = findScripts(html);
  const markup = markupOnly(html);

  if (/<[a-z][^>]*\son[a-z]+\s*=/i.test(markup)) problems.push('An inline event handler attribute (on*=) is present.');

  if (target === 'web') {
    if (scripts.some((script) => script.inline)) problems.push('The web target must not contain inline <script> (script-src is \'self\').');
    if (readMetaCsp(html).length) problems.push('The web target sends its CSP as an HTTP header (vercel.json), not a meta tag.');
    return problems;
  }

  if (scripts.some((script) => !script.inline)) problems.push('The offline target must not load external scripts (<script src>).');
  if (/<link\b[^>]*\brel=["']?(?:stylesheet|modulepreload|preload)\b/i.test(markup)) {
    problems.push('The offline target must not link external stylesheets or preloads.');
  }

  const metas = readMetaCsp(html);
  if (metas.length !== 1) {
    problems.push(`Expected exactly one CSP meta tag, found ${metas.length}.`);
    return problems;
  }

  const hashes = hashInlineScripts(html);
  const listed = parseCsp(metas[0]).find(([name]) => name === 'script-src')?.[1] ?? [];
  for (const hash of hashes) {
    if (!listed.includes(`'${hash}'`)) problems.push(`Inline script ${hash} has no matching hash in script-src.`);
  }
  if (hashes.length && metas[0] !== cspHeader('offline', { scriptHashes: hashes })) {
    problems.push('The CSP meta tag does not equal the policy in tools/build/csp.mjs.');
  }

  const metaAt = markup.search(metaPattern);
  const firstActive = markup.search(/<(?:script|style|link)\b/i);
  if (firstActive !== -1 && metaAt > firstActive) problems.push('The CSP meta tag must come before every script, style and link.');

  return problems;
}

// CSP lint used by the safety guard (ADR-0015). Kept apart from tools/build/csp.mjs
// so that the policy and the rules that check it are not edited in one place.
import { parseCsp } from '../build/csp.mjs';

// Sources a policy may use. Anything else (wildcards, hosts, schemes such as
// https: or blob:, 'unsafe-eval' outside script-src, 'unsafe-hashes', nonces) fails the guard.
const hashSource = /^'sha(?:256|384|512)-[A-Za-z0-9+/]+={0,2}'$/;
const dataAllowed = new Set(['img-src', 'font-src', 'media-src']);
const inlineAllowed = new Set(['style-src', 'style-src-elem', 'style-src-attr']);
const mustBeNone = ['default-src', 'object-src', 'base-uri'];
// ADR-0038: the web, for lessons. Never for scripts, styles, fonts or objects.
const webAllowed = new Set(['img-src', 'connect-src', 'frame-src', 'form-action']);

/**
 * Lint a serialized policy. Returns a list of problems.
 * @param {string} csp
 */
export function lintCsp(csp) {
  const problems = [];
  const directives = parseCsp(csp);
  const byName = new Map(directives);

  for (const [name, sources] of directives) {
    for (const source of sources) {
      const lower = source.toLowerCase();
      if (lower === "'self'" || lower === "'none'") continue;
      if (hashSource.test(source) && name.startsWith('script-src')) continue;
      // ADR-0038: needed to run lesson JavaScript.
      if (lower === "'unsafe-eval'" && name === 'script-src') continue;
      if (lower === 'data:' && dataAllowed.has(name)) continue;
      // ADR-0035: sound and video only, never a script, a style, an image or a connection.
      if (lower === 'https:' && name === 'media-src') continue;
      if ((lower === 'https:' || lower === 'http:') && webAllowed.has(name)) continue;
      if (lower === "'unsafe-inline'" && inlineAllowed.has(name)) continue;
      // ADR-0038: handlers written in a lesson's HTML. Inline <script> stays blocked.
      if (lower === "'unsafe-inline'" && name === 'script-src-attr') continue;

      let reason = 'is not an allowed source';
      if (lower.includes('unsafe-eval')) reason = 'is forbidden (no eval)';
      else if (source.includes('*')) reason = 'is a wildcard';
      else if (/^[a-z][a-z0-9+.-]*:$/i.test(source)) reason = 'is a bare scheme (acts as a wildcard)';
      else if (lower === "'unsafe-inline'") reason = 'is allowed only in style-src';
      problems.push(`${name}: ${source} ${reason}.`);
    }
  }

  for (const name of mustBeNone) {
    const sources = byName.get(name);
    if (!sources || sources.length !== 1 || sources[0] !== "'none'") problems.push(`${name} must be 'none'.`);
  }
  if (!byName.has('script-src')) problems.push('script-src is missing.');

  return problems;
}

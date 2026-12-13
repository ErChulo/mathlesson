// MathLive finds its own address from a stack trace, to resolve its font and sound folders, and
// logs two errors when it cannot: always so for an inline script in a file (the offline build and
// the exports). The app sets both folders to null (mathliveRuntime.ts), so the address is unused.
// This removes the two log calls. mathlive is pinned; an upgrade that changes the code fails here.
const LOG = /console\.error\([\w$]+\),console\.error\(`Can't use relative paths to specify assets location[^`]*`\),/;

/** @param {string} code */
export function withoutLocationError(code) {
  if (!LOG.test(code)) throw new Error('mathlive: the asset location error was not found; check mathlive-location-plugin.mjs.');
  return code.replace(LOG, '');
}

export function mathliveLocationPlugin() {
  return {
    name: 'mathlesson-mathlive-location',
    apply: 'build',
    transform(code, id) {
      return id.endsWith('/node_modules/mathlive/mathlive.min.mjs') ? { code: withoutLocationError(code), map: null } : null;
    },
  };
}

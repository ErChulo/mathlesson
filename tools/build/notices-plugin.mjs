// Vite plugin (gate G7b): third-party notices from the packages that are really in the bundle.
// web:     writes dist/THIRD-PARTY-NOTICES.txt.
// offline: puts the same text in an inert <template> in dist-offline/index.html.
// The list is taken in generateBundle, before vite-plugin-singlefile removes the inlined chunks.
import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { packageDirsOf } from './chunk-map-plugin.mjs';
import { collectNotices, embedNotices, renderNotices } from './notices.mjs';

export const NOTICES_FILE = 'THIRD-PARTY-NOTICES.txt';

/**
 * @param {'web' | 'offline'} target
 * @param {{ root?: string, overridesDir?: string }} [options]
 */
export function noticesPlugin(
  target,
  { root = process.cwd(), overridesDir = fileURLToPath(new URL('./license-overrides', import.meta.url)) } = {},
) {
  let outDir = '';
  let text = '';

  return {
    name: `mathlesson-notices-${target}`,
    apply: 'build',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir);
    },
    generateBundle(_options, bundle) {
      const chunks = Object.values(bundle).filter((output) => output.type === 'chunk');
      const packageDirs = [...new Set(chunks.flatMap((chunk) => packageDirsOf(chunk, root)))].sort();
      text = renderNotices(collectNotices({ root, packageDirs, overridesDir }));
      if (target === 'web') this.emitFile({ type: 'asset', fileName: NOTICES_FILE, source: text });
    },
    closeBundle() {
      if (target !== 'offline' || !text) return;
      const path = join(outDir, 'index.html');
      writeFileSync(path, embedNotices(readFileSync(path, 'utf8'), text));
    },
  };
}

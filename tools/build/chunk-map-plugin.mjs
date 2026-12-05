// Vite plugin (gate G6): writes dist/.vite/chunks.json, the chunk graph `npm run bundle:report`
// checks. For each JS chunk: whether it is the entry, its static and dynamic imports, and the npm
// packages whose code it holds. Vite's manifest has the imports but not the packages, and the
// packages are what show that KaTeX, Plotly or Mermaid stay out of the initial load.
import { packageOf } from '../analysis/bundle-budget.mjs';

export const CHUNK_MAP_FILE = '.vite/chunks.json';

export function chunkMapPlugin() {
  return {
    name: 'mathlesson-chunk-map',
    apply: 'build',
    generateBundle(_options, bundle) {
      const chunks = Object.values(bundle)
        .filter((output) => output.type === 'chunk')
        .map((chunk) => ({
          file: chunk.fileName,
          name: chunk.name,
          isEntry: chunk.isEntry,
          imports: [...chunk.imports],
          dynamicImports: [...chunk.dynamicImports],
          packages: [
            ...new Set(
              Object.entries(chunk.modules)
                .filter(([, info]) => info.renderedLength > 0)
                .map(([id]) => packageOf(id))
                .filter(Boolean),
            ),
          ].sort(),
        }))
        .sort((a, b) => a.file.localeCompare(b.file));
      this.emitFile({ type: 'asset', fileName: CHUNK_MAP_FILE, source: `${JSON.stringify(chunks, null, 2)}\n` });
    },
  };
}

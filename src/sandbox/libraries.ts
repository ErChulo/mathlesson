// The text of what a frame needs, sent to it on demand. These are copies for the frame: the app's
// own Plotly draws charts, and Arquero is used nowhere else.
import type { Job } from './frame';

export async function librariesFor(kind: Job['kind']): Promise<string[]> {
  const runtime = (await import('./frameRuntime.js?raw')).default;
  if (kind === 'table') return [(await import('../../node_modules/arquero/dist/arquero.min.js?raw')).default, runtime];
  if (kind === 'board') return [(await import('../../node_modules/jsxgraph/distrib/jsxgraphcore.js?raw')).default, runtime];
  return [runtime];
}

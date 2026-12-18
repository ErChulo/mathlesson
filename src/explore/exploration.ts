// The data of an interactive exploration (v4.9.22 data-explore widgets). data-fn is JavaScript, run
// as v4.9.22 ran it (ADR-0038).

export type ExplorationParam = { id: string; label: string; min: number; max: number; step: number; value: number };

export type Exploration = {
  kind: '2d' | '3d';
  title: string;
  params: ExplorationParam[];
  xrange: [number, number];
  yrange: [number, number];
  xlabel: string;
  ylabel: string;
  /** Pixels, when the widget asked for one (v4.9.22: style height). */
  height?: number;
  evaluate: (x: number, y: number, params: Record<string, number>) => unknown;
};

/** As v4.9.22: the text is put after `return (` and called. Throws when it is not JavaScript. */
function compile(source: string, kind: '2d' | '3d'): Exploration['evaluate'] {
  if (kind === '3d') {
    const fn = new Function('x', 'y', 'p', `return (${source}\n)(x,y,p)`) as (x: number, y: number, p: unknown) => unknown;
    return (x, y, params) => fn(x, y, params);
  }
  const fn = new Function('x', 'p', `return (${source}\n)(x,p)`) as (x: number, p: unknown) => unknown;
  return (x, _, params) => fn(x, params);
}

function json(text: string | undefined, fallback: unknown): unknown {
  if (text === undefined) return fallback;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

function range(value: unknown): [number, number] | null {
  if (!Array.isArray(value)) return null;
  const [low, high] = value as number[];
  return Number.isFinite(low) && Number.isFinite(high) && low < high ? [low, high] : null;
}

function param(value: unknown): ExplorationParam | null {
  const { id, label, min, max, step, value: start } = (value ?? {}) as Record<string, unknown>;
  const numbers = [min, max, step, start];
  if (typeof id !== 'string' || !/^[A-Za-z_]\w*$/.test(id) || !numbers.every(Number.isFinite)) return null;
  return { id, label: String(label ?? id), min: min as number, max: max as number, step: step as number, value: start as number };
}

/** Null when the widget's data is not something the app can draw. */
export function readExploration(attributes: Record<string, string>): Exploration | null {
  const kind = attributes['data-explore'];
  if (kind !== '2d' && kind !== '3d') return null;
  const fallbackRange = kind === '2d' ? [-5, 5] : [-3, 3];
  const raw = json(attributes['data-params'], []);
  const params = Array.isArray(raw) ? raw.map(param) : null;
  const xrange = range(json(attributes['data-xrange'], fallbackRange));
  const yrange = range(json(attributes['data-yrange'], fallbackRange));
  if (!params || !params.every((p) => p !== null) || !xrange || !yrange) return null;
  const height = Number(attributes['data-height']);
  const source = attributes['data-fn'] ?? (kind === '2d' ? '(x,p)=>0' : '(x,y,p)=>0');
  let evaluate: Exploration['evaluate'];
  try {
    evaluate = compile(source, kind);
  } catch {
    return null;
  }
  return {
    kind,
    title: attributes['data-title'] ?? (kind === '2d' ? 'Exploration' : '3D surface'),
    params: params as ExplorationParam[],
    xrange,
    yrange,
    xlabel: attributes['data-xlabel'] ?? 'x',
    ylabel: attributes['data-ylabel'] ?? 'y',
    ...(Number.isFinite(height) && height >= 100 && height <= 1200 ? { height } : {}),
    evaluate,
  };
}

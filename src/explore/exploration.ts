// The data of an interactive exploration (v4.9.22 data-explore widgets). v4.9.22 ran data-fn as
// JavaScript. Here an arrow function of plain math is translated into what the answer parser reads;
// any other function is left to the sandbox (ADR-0022, ADR-0037). Nothing is executed here.
import { parse } from 'acorn';
import { parseMath } from '../quiz/parseMath';

export type ExplorationParam = { id: string; label: string; min: number; max: number; step: number; value: number };

export type Exploration = {
  kind: '2d' | '3d';
  title: string;
  params: ExplorationParam[];
  xrange: [number, number];
  yrange: [number, number];
  xlabel: string;
  ylabel: string;
  /** data-fn as written, for the sandbox. */
  source: string;
  /** Null when the app cannot read the formula. */
  evaluate: ((x: number, y: number, params: Record<string, number>) => number) | null;
};

/** Single names the parser reads as variables, to stand in for parameter ids of any length. */
const PLACEHOLDERS = ['alpha', 'beta', 'gamma', 'delta', 'epsilon', 'theta', 'lambda', 'mu'];
const MATH: Record<string, string> = { sin: 'sin', cos: 'cos', tan: 'tan', asin: 'arcsin', acos: 'arccos', atan: 'arctan', exp: 'exp', sqrt: 'sqrt', log: 'ln', log10: 'log' };
const ARROW = /^\s*\(\s*x\s*,\s*(?:y\s*,\s*)?p\s*\)\s*=>([^;{}]+)$/;

function compile(source: string, ids: string[]): Exploration['evaluate'] {
  if (ids.length > PLACEHOLDERS.length) return null;
  const body = ARROW.exec(source)?.[1];
  if (body === undefined) return null;
  let known = true;
  const text = body
    .replace(/\*\*/g, '^')
    .replace(/\bMath\s*\.\s*(\w+)/g, (_, name: string) => {
      if (name === 'PI') return ' pi ';
      if (name === 'E') return ' e ';
      known &&= Object.hasOwn(MATH, name);
      return ` ${MATH[name]} `;
    })
    .replace(/\bp\s*\.\s*(\w+)/g, (_, id: string) => {
      const index = ids.indexOf(id);
      known &&= index >= 0;
      return ` \\${PLACEHOLDERS[index]} `;
    });
  const parsed = known ? parseMath(text) : undefined;
  const allowed = new Set(['x', 'y', ...PLACEHOLDERS.slice(0, ids.length)]);
  if (!parsed?.variables.every((name) => allowed.has(name))) return null;
  return (x, y, params) => parsed.evaluate({ x, y, ...Object.fromEntries(ids.map((id, i) => [PLACEHOLDERS[i], params[id]])) });
}

/** Whether the text is one JavaScript expression. Parsing runs none of it. */
function isExpression(source: string): boolean {
  try {
    parse(`(${source}\n)`, { ecmaVersion: 'latest' });
    return true;
  } catch {
    return false;
  }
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
  const source = attributes['data-fn'] ?? '(x,p)=>0';
  if (!isExpression(source)) return null;
  const evaluate = compile(source, params.map((p) => p!.id));
  return {
    kind,
    title: attributes['data-title'] ?? (kind === '2d' ? 'Exploration' : '3D surface'),
    params: params as ExplorationParam[],
    xrange,
    yrange,
    xlabel: attributes['data-xlabel'] ?? 'x',
    ylabel: attributes['data-ylabel'] ?? 'y',
    source,
    evaluate,
  };
}

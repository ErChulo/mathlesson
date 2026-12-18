// The v4.9.22 calculator's operations, on the two engines it used (ADR-0023): math.js for numbers,
// units and matrices, Nerdamer for algebra. Both parse the input as math; nothing typed here runs
// as code.
import type { MathJsInstance } from 'mathjs';
import type nerdamer from 'nerdamer';

export type Engines = { nerdamer: typeof nerdamer; math: MathJsInstance };

export const operations = [
  { id: 'evaluate', label: 'Evaluate numerically' },
  { id: 'simplify', label: 'Simplify' },
  { id: 'expand', label: 'Expand' },
  { id: 'factor', label: 'Factor' },
  { id: 'differentiate', label: 'Differentiate' },
  { id: 'integrate', label: 'Integrate' },
  { id: 'solve', label: 'Solve' },
  { id: 'substitute', label: 'Substitute values' },
  { id: 'latex', label: 'LaTeX preview' },
] as const;

export type Operation = (typeof operations)[number]['id'];
export type Calculation = { operation: Operation; input: string; variable: string; substitutions: string };
export type Result = { raw: string; latex: string; engine: string };

type Expression = { text(): string; toTeX(): string; valueOf(): unknown; evaluate(): Expression };
const MAX_LENGTH = 500;
const NAME = /^[A-Za-z_]\w*$/;
const LOOKS_LIKE_LATEX = /\\[a-zA-Z]+|[_^]\{|\\[{}_^]/;

function substitutionsOf(text: string): Record<string, string> {
  const entries = text.split(/[;,]/).flatMap((pair) => {
    const [name, value] = pair.split('=').map((part) => part.trim());
    return value && NAME.test(name) ? [[name, value]] : [];
  });
  return Object.fromEntries(entries);
}

type MathJs = Pick<MathJsInstance, 'evaluate' | 'parse' | 'simplify' | 'format'>;
const restricted = new WeakMap<MathJsInstance, MathJs>();

/** As math.js advises for typed input: an expression cannot redefine or extend the engine. */
function restrict(math: MathJsInstance): MathJs {
  let safe = restricted.get(math);
  if (!safe) {
    const { evaluate, parse, simplify, format } = math;
    safe = { evaluate, parse, simplify, format };
    const disabled = (name: string) => () => {
      throw new Error(`${name} is disabled.`);
    };
    const names = ['import', 'createUnit', 'evaluate', 'parse', 'simplify', 'derivative', 'resolve'];
    math.import(Object.fromEntries(names.map((name) => [name, disabled(name)])), { override: true });
    restricted.set(math, safe);
  }
  return safe;
}

/** Throws an Error with a message fit to show. */
export function calculate({ nerdamer: engine, math: instance }: Engines, { operation, input, variable, substitutions }: Calculation): Result {
  const math = restrict(instance);
  const text = input.trim();
  if (!text) throw new Error('Enter an expression first.');
  if (text.length > MAX_LENGTH) throw new Error(`The expression is longer than ${MAX_LENGTH} characters.`);
  // The LaTeX of what was typed (v4.9.22): nothing substituted, both sides of an equation kept.
  if (operation === 'latex') {
    // Each side on its own: the engine's equations have no LaTeX form.
    const side = (one: string) => (engine(one) as unknown as Expression).toTeX();
    const tex = LOOKS_LIKE_LATEX.test(text) ? text : text.split('=').map(side).join('=');
    return { raw: tex, latex: tex, engine: 'Nerdamer' };
  }
  const by = variable.trim() || 'x';
  if (!NAME.test(by)) throw new Error('The variable must be a name, such as x.');

  const sides = text.split('=');
  if (sides.length > 2) throw new Error('Use at most one equals sign.');
  // Simplify and expand keep the equals sign (v4.9.22): each side on its own, joined again.
  if (sides.length === 2 && (operation === 'simplify' || operation === 'expand')) {
    // math.js cannot read an equals sign, so a simplify goes to the engine (as in v4.9.22).
    const parts = sides.map((side) => {
      const one = (engine(`${operation}(${side})`) as unknown as Expression);
      return { raw: one.text(), latex: one.toTeX() };
    });
    return { raw: parts.map((part) => part.raw).join('='), latex: parts.map((part) => part.latex).join('='), engine: operation === 'simplify' ? 'math.js simplify + Nerdamer fallback' : 'Nerdamer' };
  }
  // Solve takes an equation as written; the other operations work on left minus right.
  const expression = sides.length === 2 && operation !== 'solve' ? `(${sides[0]})-(${sides[1]})` : text;
  const call: Partial<Record<Operation, string>> = {
    expand: `expand(${expression})`,
    factor: `factor(${expression})`,
    differentiate: `diff(${expression}, ${by})`,
    integrate: `integrate(${expression}, ${by})`,
    solve: `solve(${expression}, ${by})`,
  };
  // v4.9.22 simplifies the expression as written, without the substitutions.
  const values = operation === 'simplify' ? {} : substitutionsOf(substitutions);
  // The package types leave out toTeX on several of its result types.
  const algebra = (text: string) => engine(text, values) as unknown as Expression;
  const numeric = () => {
    const scope = Object.fromEntries(Object.entries(values).map(([name, value]) => [name, attempt(() => math.evaluate(value), value)]));
    return math.format(math.evaluate(expression, scope), { precision: 14 });
  };
  const texOf = (text: string) => attempt(() => math.parse(text).toTex({ parenthesis: 'keep' }), '') || attempt(() => algebra(text).toTeX(), text);

  if (operation === 'evaluate') {
    const raw = numeric();
    return { raw, latex: texOf(raw), engine: 'math.js' };
  }
  if (operation === 'simplify') {
    // A quotient of polynomials that divides out is cancelled first, then math.js has its turn.
    const cancelled = expression.includes('/') ? attempt(() => algebra(`simplify(${expression})`).text(), '') : '';
    if (cancelled && !cancelled.includes('/')) return { raw: cancelled, latex: texOf(cancelled), engine: 'polynomial cancellation' };
    const fallback = 'math.js simplify + Nerdamer fallback';
    try {
      const node = math.simplify(expression);
      return { raw: node.toString(), latex: node.toTex({ parenthesis: 'keep' }), engine: fallback };
    } catch {
      const output = algebra(`simplify(${expression})`);
      return { raw: output.text(), latex: output.toTeX(), engine: fallback };
    }
  }
  if (operation === 'substitute') {
    let latex = '';
    const byMath = attempt(numeric, undefined, (message) => message);
    const byAlgebra = attempt(
      () => {
        const output = algebra(expression);
        latex = output.toTeX();
        return output.text();
      },
      undefined,
      (message) => message,
    );
    return { raw: `math.js: ${byMath}\nNerdamer: ${byAlgebra}`, latex: latex || texOf(expression), engine: 'math.js + Nerdamer' };
  }
  const output = algebra(call[operation] ?? expression);
  const raw = output.text();
  if (operation !== 'solve') return { raw, latex: output.toTeX(), engine: 'Nerdamer' };
  // Solutions come as a set, which has no LaTeX form of its own.
  const solutions = raw.replace(/^[[{]|[\]}]$/g, '').split(',').filter(Boolean);
  return { raw, latex: `\\{${solutions.map((one) => engine.convertToLaTeX(one.trim())).join(',\\; ')}\\}`, engine: 'Nerdamer' };
}

/** What `run` gives, or `otherwise` (from the message, when asked) if it fails. */
function attempt<T>(run: () => T, otherwise: T, explain?: (message: string) => T): T {
  try {
    return run();
  } catch (cause) {
    return explain ? explain((cause as Error).message) : otherwise;
  }
}

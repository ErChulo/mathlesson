// The v4.9.22 calculator's operations, on the Nerdamer engine it used (ADR-0023). Nerdamer parses
// the input as math; nothing typed here runs as code.
import type nerdamer from 'nerdamer';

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
export type Result = { raw: string; latex: string };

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

/** Throws an Error with a message fit to show. */
export function calculate(engine: typeof nerdamer, { operation, input, variable, substitutions }: Calculation): Result {
  const text = input.trim();
  if (!text) throw new Error('Enter an expression first.');
  if (text.length > MAX_LENGTH) throw new Error(`The expression is longer than ${MAX_LENGTH} characters.`);
  // The LaTeX of what was typed (v4.9.22): nothing substituted, both sides of an equation kept.
  if (operation === 'latex') {
    // Each side on its own: the engine's equations have no LaTeX form.
    const side = (one: string) => (engine(one) as unknown as Expression).toTeX();
    const tex = LOOKS_LIKE_LATEX.test(text) ? text : text.split('=').map(side).join('=');
    return { raw: tex, latex: tex };
  }
  const by = variable.trim() || 'x';
  if (!NAME.test(by)) throw new Error('The variable must be a name, such as x.');

  const sides = text.split('=');
  if (sides.length > 2) throw new Error('Use at most one equals sign.');
  // Solve takes an equation as written; the other operations work on left minus right.
  const expression = sides.length === 2 && operation !== 'solve' ? `(${sides[0]})-(${sides[1]})` : text;
  const call: Partial<Record<Operation, string>> = {
    simplify: `simplify(${expression})`,
    expand: `expand(${expression})`,
    factor: `factor(${expression})`,
    differentiate: `diff(${expression}, ${by})`,
    integrate: `integrate(${expression}, ${by})`,
    solve: `solve(${expression}, ${by})`,
  };
  // v4.9.22 simplifies the expression as written, and "substitute" with nothing to put in evaluates it.
  const values = operation === 'simplify' ? {} : substitutionsOf(substitutions);
  // The package types leave out toTeX on several of its result types.
  const output = engine(call[operation] ?? expression, values) as unknown as Expression;
  if (operation === 'evaluate') {
    const value = output.evaluate();
    // A number is shown in decimals; an expression with a variable left in it stays as it is.
    const number = Number(value.valueOf());
    const raw = Number.isFinite(number) ? String(number) : value.text();
    return { raw, latex: Number.isFinite(number) ? raw : value.toTeX() };
  }
  const raw = output.text();
  if (operation !== 'solve') return { raw, latex: output.toTeX() };
  // Solutions come as a set, which has no LaTeX form of its own.
  const solutions = raw.replace(/^[[{]|[\]}]$/g, '').split(',').filter(Boolean);
  return { raw, latex: `\\{${solutions.map((one) => engine.convertToLaTeX(one.trim())).join(',\\; ')}\\}` };
}

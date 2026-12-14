// A small parser for the LaTeX and ASCII math that answers are written in (ADR-0019). It builds a
// function of the variables; answer text is never executed (ADR-0010).

export type Env = Record<string, number>;
export type MathFunction = (env: Env) => number;
export type ParsedMath = { evaluate: MathFunction; variables: string[] };

const MAX_LENGTH = 500;
const MAX_DEPTH = 60;

const FUNCTIONS: Record<string, (x: number) => number> = {
  sin: Math.sin,
  cos: Math.cos,
  tan: Math.tan,
  arcsin: Math.asin,
  arccos: Math.acos,
  arctan: Math.atan,
  ln: Math.log,
  log: Math.log10,
  exp: Math.exp,
};
const GREEK = new Set(['alpha', 'beta', 'gamma', 'delta', 'epsilon', 'theta', 'lambda', 'mu', 'rho', 'sigma', 'phi', 'omega']);
const SPACING = new Set([',', ';', ':', '!', ' ', 'left', 'right', 'quad', 'qquad']);
const COMMANDS: Record<string, string> = { cdot: '*', times: '*', div: '/', lvert: '|', rvert: '|', vert: '|', '{': '(', '}': ')', dfrac: 'frac', tfrac: 'frac', exponentialE: 'e' };
const SYMBOLS: Record<string, string> = { '×': '*', '·': '*', '÷': '/', '−': '-', 'π': 'pi' };
const INVERSE: Record<string, string> = { sin: 'arcsin', cos: 'arccos', tan: 'arctan' };
const MINUS_ONE = [['{', '-', '1', '}'], ['(', '-', '1', ')'], ['-', '1']];
/** A whole number written against a fraction of whole numbers. Not after ^ or _, or as an argument. */
const MIXED_NUMBER =
  /(?<![\d.^_]\s*|\\(?:sqrt|frac|dfrac|tfrac|binom)\s*)(\d+)\s*\\[dt]?frac\s*(?:\{\s*(\d+)\s*\}|(\d))\s*(?:\{\s*(\d+)\s*\}|(\d))/g;

/** Two numbers side by side are neither a product nor one number. An argument (\frac 1 2) is not such a pair. */
const SPACED_NUMBERS = /(?<![\^_A-Za-z\d.]\s*)\d+(?:\.\d+)?\s+\.?\d/;

class Unparseable extends Error {}

/** LaTeX's spacing commands mean what a typed space means. */
const SPACE_COMMAND = /\\(?:[,;:! ]|q?quad(?![A-Za-z]))/g;

function tokenize(source: string): string[] {
  const spaced = source.replace(SPACE_COMMAND, ' ');
  if (SPACED_NUMBERS.test(spaced)) throw new Unparseable(source);
  const text = spaced
    .replace(/\\(?:mathrm|operatorname|text)\s*\{\s*([A-Za-z]+)\s*\}/g, (_match, name: string) =>
      name in FUNCTIONS ? `\\${name} ` : ` ${name} `,
    )
    // 1½ is one and a half, not one times a half.
    .replace(MIXED_NUMBER, '($1+\\frac{$2$3}{$4$5})');
  const pattern = /\s+|\\([A-Za-z]+|.)|(\d+(?:\.\d+)?|\.\d+)|(arcsin|arccos|arctan|sqrt|sin|cos|tan|exp|log|ln|pi)|([A-Za-z])|([-+*/^!%()[\]{}|_×·÷−π])|(.)/g;
  const tokens: string[] = [];
  for (const [match, command, number, word, letter, symbol, other] of text.matchAll(pattern)) {
    if (other !== undefined) throw new Unparseable(match);
    if (command !== undefined) {
      if (!SPACING.has(command)) tokens.push(COMMANDS[command] ?? command);
    } else if (number ?? word ?? letter) tokens.push((number ?? word ?? letter) as string);
    else if (symbol !== undefined) tokens.push(SYMBOLS[symbol] ?? symbol);
  }
  return tokens;
}

function factorial(x: number): number {
  if (!Number.isInteger(x) || x < 0 || x > 170) return NaN;
  let product = 1;
  for (let k = 2; k <= x; k += 1) product *= k;
  return product;
}

const isNumber = (token: string | undefined) => token !== undefined && /^[\d.]/.test(token);
const isVariable = (token: string) => /^[A-Za-z]$/.test(token) || GREEK.has(token);
const startsFactor = (token: string | undefined) =>
  token !== undefined && (isNumber(token) || isVariable(token) || ['pi', 'frac', 'binom', 'sqrt', '(', '[', '{'].includes(token) || token in FUNCTIONS);

/** Undefined when the text is not an expression this parser knows. */
export function parseMath(source: string): ParsedMath | undefined {
  if (!source.trim() || source.length > MAX_LENGTH) return undefined;
  const variables = new Set<string>();
  let tokens: string[];
  let at = 0;
  let depth = 0;
  // Bars open and close with one character: inside an open pair, the next one closes it.
  let bars = 0;

  const peek = () => tokens[at];
  const take = () => {
    const token = tokens[at++];
    if (token === undefined) throw new Unparseable('unexpected end');
    return token;
  };
  const expect = (token: string) => {
    if (take() !== token) throw new Unparseable(`expected ${token}`);
  };
  const nested = <T>(parse: () => T): T => {
    if (++depth > MAX_DEPTH) throw new Unparseable('too deep');
    const result = parse();
    depth -= 1;
    return result;
  };

  function expression(): MathFunction {
    let value = term();
    while (peek() === '+' || peek() === '-') {
      const sign = take() === '+' ? 1 : -1;
      const left = value;
      const right = term();
      value = (env) => left(env) + sign * right(env);
    }
    return value;
  }

  function term(): MathFunction {
    let value = unary();
    for (;;) {
      const left = value;
      if (peek() === '*' || peek() === '/') {
        const divide = take() === '/';
        const right = unary();
        value = divide ? (env) => left(env) / right(env) : (env) => left(env) * right(env);
      } else if (startsFactor(peek()) || (peek() === '|' && bars === 0)) {
        const right = power();
        value = (env) => left(env) * right(env);
      } else return value;
    }
  }

  function unary(): MathFunction {
    return nested(() => {
      if (peek() === '+') {
        take();
        return unary();
      }
      if (peek() === '-') {
        take();
        const operand = unary();
        return (env: Env) => -operand(env);
      }
      return power();
    });
  }

  function power(): MathFunction {
    let base = atom();
    while (peek() === '!' || peek() === '%') {
      const percent = take() === '%';
      const operand = base;
      base = percent ? (env) => operand(env) / 100 : (env) => factorial(operand(env));
    }
    if (peek() !== '^') return base;
    take();
    const exponent = unary();
    const operand = base;
    return (env) => operand(env) ** exponent(env);
  }

  /** The argument of \frac or \sqrt: a group, or one digit or letter, as TeX reads it. */
  function argument(): MathFunction {
    const next = peek();
    if (isNumber(next) && next.length > 1) {
      tokens.splice(at, 1, next[0], next.slice(1));
    }
    return atom();
  }

  function group(close: string): MathFunction {
    const outer = bars;
    bars = close === '|' ? outer + 1 : 0;
    const inner = nested(expression);
    expect(close);
    bars = outer;
    return inner;
  }

  function apply(written: string): MathFunction {
    let name = written;
    // \sin^{-1} is the inverse function, not one over the sine.
    if (Object.hasOwn(INVERSE, name) && peek() === '^') {
      const power = MINUS_ONE.find((shape) => shape.every((token, i) => tokens[at + 1 + i] === token));
      if (power) {
        at += 1 + power.length;
        name = INVERSE[name];
      }
    }
    let fn = (x: number, _env: Env) => FUNCTIONS[name](x);
    if (name === 'log' && peek() === '_') {
      take();
      const base = argument();
      fn = (x, env) => Math.log(x) / Math.log(base(env));
    }
    let exponent: MathFunction | undefined;
    if (peek() === '^') {
      take();
      exponent = argument();
    }
    // \sin(x)^2 squares the sine; \sin 2x is the sine of 2x.
    let operand: MathFunction;
    if (peek() === '(' || peek() === '{') operand = atom();
    else {
      operand = unary();
      while (startsFactor(peek()) && !(peek() in FUNCTIONS)) {
        const left = operand;
        const right = power();
        operand = (env) => left(env) * right(env);
      }
    }
    return exponent ? (env) => fn(operand(env), env) ** exponent(env) : (env) => fn(operand(env), env);
  }

  function atom(): MathFunction {
    return nested(() => {
      const token = take();
      if (isNumber(token)) {
        const value = Number(token);
        return () => value;
      }
      if (token === '(') return group(')');
      if (token === '[') return group(']');
      if (token === '{') return group('}');
      if (token === '|') {
        const inner = group('|');
        return (env: Env) => Math.abs(inner(env));
      }
      if (token === 'pi') return () => Math.PI;
      if (token === 'e') return () => Math.E;
      if (token === 'frac') {
        const top = argument();
        const bottom = argument();
        return (env: Env) => top(env) / bottom(env);
      }
      if (token === 'binom') {
        const n = argument();
        const k = argument();
        return (env: Env) => factorial(n(env)) / (factorial(k(env)) * factorial(n(env) - k(env)));
      }
      if (token === 'sqrt') {
        let index: MathFunction = () => 2;
        if (peek() === '[') {
          take();
          index = group(']');
        }
        const radicand = argument();
        return (env: Env) => {
          const n = index(env);
          const x = radicand(env);
          return x < 0 && n % 2 === 1 ? -((-x) ** (1 / n)) : x ** (1 / n);
        };
      }
      if (Object.hasOwn(FUNCTIONS, token)) return apply(token);
      if (isVariable(token)) {
        let name = token;
        if (peek() === '_') {
          take();
          const braced = peek() === '{';
          if (braced) take();
          name += `_${take()}`;
          if (braced) expect('}');
        }
        variables.add(name);
        return (env: Env) => env[name];
      }
      throw new Unparseable(token);
    });
  }

  try {
    tokens = tokenize(source);
    const evaluate = expression();
    if (at !== tokens.length) return undefined;
    return { evaluate, variables: [...variables].sort() };
  } catch (error) {
    if (error instanceof Unparseable) return undefined;
    throw error;
  }
}

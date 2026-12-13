import { parseMath, type ParsedMath } from './parseMath';

/** v4.9.22 accepted two numbers this close as equal. */
export const EXACT_TOLERANCE = 1e-6;
const RELATIVE_TOLERANCE = 1e-9;
const MIN_COMPARED_POINTS = 3;

// Fixed points, none of them "round", so an isolated hole such as x = 1 is never sampled.
const POINTS = [0.3127, 1.7291, 2.4113, -0.6137, -1.8429, 3.9171, 0.0871, -2.7193, 5.3019, 1.1093, -4.2077, 7.6131, 9.2113, 13.3717];

/** Other spellings of the same text, as a math field or a keyboard writes them. */
const SPELLINGS: [RegExp, string][] = [
  [/\\(?:left|right)(?![A-Za-z])/g, ''],
  [/\\[dt]frac/g, '\\frac'],
  [/\\lbrace(?![A-Za-z])/g, '\\{'],
  [/\\rbrace(?![A-Za-z])/g, '\\}'],
  [/\\lbrack(?![A-Za-z])/g, '['],
  [/\\rbrack(?![A-Za-z])/g, ']'],
  [/\\gt(?![A-Za-z])/g, '>'],
  [/\\lt(?![A-Za-z])/g, '<'],
  [/\\geq?(?![A-Za-z])|>=/g, '≥'],
  [/\\leq?(?![A-Za-z])|<=/g, '≤'],
  [/\\imaginaryI(?![A-Za-z])/g, 'i'],
  // Symbols typed as characters.
  [/²/g, '^2'],
  [/³/g, '^3'],
  [/√\s*(\d+(?:\.\d+)?)/g, '\\sqrt{$1}'],
  [/√/g, '\\sqrt '],
  [/∞/g, '\\infty '],
  [/(?:±|\\pm(?![A-Za-z]))\s*/g, '\\pm '],
  // Thousands separators, then scientific notation.
  [/(\d)(?:\\,|\{,\})(?=\d{3}(?!\d))/g, '$1'],
  [/(?<![A-Za-z\\\d.])(\d+(?:\.\d+)?)[eE]([+-]?\d+)(?![\d.])/g, '($1\\cdot10^{$2})'],
  // Thousands written with spaces. An argument (\log_2 100) stays apart.
  [/(?<=(?<![\^_A-Za-z\d.]\s*)(?<!\d)\d{1,3}(?: \d{3})*) (?=\d{3}(?!\d))/g, ''],
  // A full stop after the answer.
  [/(?<=[A-Za-z\d)\]}])\.$/, ''],
  // A word typed in a math field.
  [/^\\(?:text|mathrm)\s*\{([^{}]*)\}$/g, '$1'],
  [/\s+/g, ' '],
  // Spaces beside punctuation mean nothing. Between letters or digits they stay.
  [/(?<!\\) (?=[()[\]{}=<>≤≥,;:+\-*/|^_])/g, ''],
  [/(?<=[()[\]{}=<>≤≥,;:+\-*/|^_]) /g, ''],
  [/^\+/g, ''],
];
const normalize = (text: string) => SPELLINGS.reduce((result, [from, to]) => result.replace(from, to), text.trim()).trim();

/** The comma separated parts, or undefined when the brackets inside do not pair up. */
function parts(text: string): string[] | undefined {
  const found: string[] = [];
  let depth = 0;
  let from = 0;
  for (let at = 0; at < text.length; at += 1) {
    if ('([{'.includes(text[at])) depth += 1;
    else if (')]}'.includes(text[at])) depth -= 1;
    else if (text[at] === ',' && depth === 0) {
      found.push(text.slice(from, at));
      from = at + 1;
    }
    if (depth < 0) return undefined;
  }
  return depth === 0 ? [...found, text.slice(from)] : undefined;
}

type List = { kind: string; items: string[] };

/** A set, a tuple or an interval. */
function asList(text: string): List | undefined {
  if (text.startsWith('\\{') && text.endsWith('\\}')) {
    const items = parts(text.slice(2, -2));
    return items && { kind: 'set', items };
  }
  if (!/^[([].*[)\]]$/.test(text)) return undefined;
  const items = parts(text.slice(1, -1));
  return items && items.length > 1 ? { kind: text[0] + text.at(-1), items } : undefined;
}

function sameList(input: string, expected: List, tolerance: number): boolean {
  let given = asList(input);
  // v4.9.22 also took a point typed without its parentheses.
  if (!given && expected.kind === '()') {
    const bare = parts(input);
    if (bare) given = { kind: '()', items: bare };
  }
  if (!given || given.kind !== expected.kind || given.items.length !== expected.items.length) return false;
  if (expected.kind !== 'set') return given.items.every((item, i) => equivalent(item, expected.items[i], tolerance));
  const left = [...expected.items];
  return given.items.every((item) => {
    const match = left.findIndex((other) => equivalent(item, other, tolerance));
    if (match >= 0) left.splice(match, 1);
    return match >= 0;
  });
}

/** `a < b` or `a ≤ b`, with the larger side always second. */
function inequality(text: string): { strict: boolean; low: string; high: string } | undefined {
  const [first, relation, second, ...more] = text.split(/([<>≤≥])/);
  if (second === undefined || more.length) return undefined;
  const rising = relation === '<' || relation === '≤';
  return { strict: relation === '<' || relation === '>', low: rising ? first : second, high: rising ? second : first };
}

/** Prose, which must not be read as a product of letters ("god" is not "dog"). */
export function isProse(text: string): boolean {
  return !text.includes('\\') && /[A-Za-z]{3,}/.test(text.replace(/arcsin|arccos|arctan|sqrt|sin|cos|tan|exp|log|ln|pi/g, ' '));
}

function sameFunction(a: ParsedMath, b: ParsedMath): boolean {
  const variables = [...new Set([...a.variables, ...b.variables])];
  let compared = 0;
  for (let k = 0; k < POINTS.length; k += 1) {
    const env = Object.fromEntries(variables.map((name, i) => [name, POINTS[(k + 3 * i) % POINTS.length] + 0.0137 * i]));
    const x = a.evaluate(env);
    const y = b.evaluate(env);
    if (!Number.isFinite(x) && !Number.isFinite(y)) continue;
    // One side undefined where the other is not: the domains differ.
    if (!Number.isFinite(x) || !Number.isFinite(y)) return false;
    if (Math.abs(x - y) > RELATIVE_TOLERANCE * Math.max(1, Math.abs(x), Math.abs(y))) return false;
    compared += 1;
  }
  return compared >= MIN_COMPARED_POINTS;
}

/** Whether two answers mean the same. `tolerance` applies to answers without variables. */
export function equivalent(input: string, expected: string, tolerance = EXACT_TOLERANCE): boolean {
  const a = normalize(input);
  const b = normalize(expected);
  if (!a || !b) return false;
  if (a === b) return true;
  if (isProse(a) || isProse(b)) return a.replace(/\.$/, '') === b.replace(/\.$/, '');
  const list = asList(b);
  if (list) return sameList(a, list, tolerance);
  const relation = inequality(b);
  if (relation) {
    const given = inequality(a);
    return (
      !!given &&
      given.strict === relation.strict &&
      equivalent(given.low, relation.low, tolerance) &&
      equivalent(given.high, relation.high, tolerance)
    );
  }
  const left = parseMath(a);
  const right = parseMath(b);
  if (!left || !right) return false;
  if (left.variables.length || right.variables.length) return sameFunction(left, right);
  return Math.abs(left.evaluate({}) - right.evaluate({})) < tolerance;
}

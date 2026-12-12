import { parseMath, type ParsedMath } from './parseMath';

/** v4.9.22 accepted two numbers this close as equal. */
export const EXACT_TOLERANCE = 1e-6;
const RELATIVE_TOLERANCE = 1e-9;
const MIN_COMPARED_POINTS = 3;

// Fixed points, none of them "round", so an isolated hole such as x = 1 is never sampled.
const POINTS = [0.3127, 1.7291, 2.4113, -0.6137, -1.8429, 3.9171, 0.0871, -2.7193, 5.3019, 1.1093, -4.2077, 7.6131, 9.2113, 13.3717];

const collapse = (text: string) => text.trim().replace(/\s+/g, ' ');
const normalize = (text: string) => collapse(text.replace(/\\(?:left|right)(?![A-Za-z])/g, '').replace(/\\[dt]frac/g, '\\frac'));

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
  if (isProse(a) || isProse(b)) return false;
  const left = parseMath(a);
  const right = parseMath(b);
  if (!left || !right) return false;
  if (left.variables.length || right.variables.length) return sameFunction(left, right);
  return Math.abs(left.evaluate({}) - right.evaluate({})) < tolerance;
}

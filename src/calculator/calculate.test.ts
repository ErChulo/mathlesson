import { all, create } from 'mathjs';
import nerdamer from 'nerdamer';
import { describe, expect, it } from 'vitest';
import { calculate, type Operation } from './calculate';

const run = (operation: Operation, input: string, substitutions = '') =>
  calculate({ nerdamer, math: create(all) }, { operation, input, variable: 'x', substitutions });

describe('calculator (v4.9.22 operations)', () => {
  it.each([
    ['simplify', '(x^2 + 2*x + 1)/(x + 1)', '1+x'],
    ['expand', '(x+1)^2', '1+2*x+x^2'],
    ['differentiate', 'x^3', '3*x^2'],
    ['integrate', '2*x', 'x^2'],
    ['evaluate', 'sqrt(16) + 1', '5'],
  ] as const)('%s %s', (operation, input, result) => {
    expect(run(operation, input).raw).toBe(result);
  });

  it('factors and solves, including an equation', () => {
    expect(run('factor', 'x^2 - 5*x + 6').raw).toContain('(-2+x)');
    expect(run('solve', 'x^2 - 5*x + 6 = 0').raw).toMatch(/^\{(3, 2|2, 3)\}$/);
  });

  it('keeps the equals sign when it simplifies or expands an equation (v4.9.22)', () => {
    expect(run('expand', 'x^2-4=0').raw).toBe('-4+x^2=0');
    expect(run('simplify', 'x^2-4=0').raw).toBe('(-2+x)*(2+x)=0');
  });

  it('applies substitutions, and renders LaTeX', () => {
    expect(run('evaluate', 'x^2 + y', 'x=3, y=1/2').raw).toBe('9.5');
    expect(run('differentiate', 'x^2').latex).toContain('x');
  });

  it('passes LaTeX through untouched for a preview', () => {
    expect(run('latex', '\\frac{a}{b}').latex).toBe('\\frac{a}{b}');
  });

  it.each(['', '((', 'x'.repeat(600)])('explains input it cannot use: %j', (input) => {
    expect(() => run('simplify', input)).toThrow(/./);
  });

  it('substitutes values and leaves the rest symbolic (v4.9.22)', () => {
    expect(run('substitute', 'a*x^2 + b', 'x=2').raw).toMatch(/4\*a|a\*4/);
  });

  it('evaluates as written when "substitute" has nothing to put in (v4.9.22)', () => {
    expect(run('substitute', 'x + 1').raw).toContain('Nerdamer: 1+x');
  });

  it('leaves the substitutions out of "simplify" (v4.9.22)', () => {
    expect(run('simplify', 'x^2 + 2*x + 1', 'x=2').raw).not.toBe('9');
  });

  it('gives the LaTeX source of what was typed (v4.9.22)', () => {
    expect(run('latex', '(x^2-1)/(x-1)', 'x=2').raw).toBe('\\frac{x^{2}-1}{x-1}');
    expect(run('latex', 'x^2-4=0').raw).toBe('x^{2}-4=0');
  });

  it.each([
    ['5 cm to inch', '', '1.9685039370079 inch'],
    ['det([1, 2; 3, 4])', '', '-2'],
    ['2 * r', 'r=2 cm', '4 cm'],
    ['0.1 + 0.2', '', '0.3'],
  ])('evaluates %s with math.js, as v4.9.22 did', (input, substitutions, result) => {
    expect(run('evaluate', input, substitutions)).toMatchObject({ raw: result, engine: 'math.js' });
  });

  it('simplifies with math.js, and cancels a quotient of polynomials first (v4.9.22)', () => {
    expect(run('simplify', '2x + 3x')).toMatchObject({ raw: '5 * x', engine: 'math.js simplify + Nerdamer fallback' });
    expect(run('simplify', '(x^2 - 1)/(x - 1)')).toMatchObject({ raw: '1+x', engine: 'polynomial cancellation' });
  });

  it('shows both engines for "substitute" (v4.9.22)', () => {
    expect(run('substitute', 'x^2', 'x=3')).toMatchObject({ raw: 'math.js: 9\nNerdamer: 9', engine: 'math.js + Nerdamer' });
    expect(run('substitute', 'x + 1').raw).toBe('math.js: Undefined symbol x\nNerdamer: 1+x');
  });

  it('does not let a typed expression change math.js', () => {
    expect(() => run('evaluate', 'import({ pi: 1 }, { override: true })')).toThrow(/disabled/);
    expect(() => run('evaluate', 'createUnit("z")')).toThrow(/disabled/);
  });
});

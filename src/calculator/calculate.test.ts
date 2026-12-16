import nerdamer from 'nerdamer';
import { describe, expect, it } from 'vitest';
import { calculate, type Operation } from './calculate';

const run = (operation: Operation, input: string, substitutions = '') =>
  calculate(nerdamer, { operation, input, variable: 'x', substitutions });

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
    expect(run('substitute', 'x + 1').raw).toBe('1+x');
  });

  it('leaves the substitutions out of "simplify" (v4.9.22)', () => {
    expect(run('simplify', 'x^2 + 2*x + 1', 'x=2').raw).not.toBe('9');
  });

  it('gives the LaTeX source of what was typed (v4.9.22)', () => {
    expect(run('latex', '(x^2-1)/(x-1)', 'x=2').raw).toBe('\\frac{x^{2}-1}{x-1}');
    expect(run('latex', 'x^2-4=0').raw).toBe('x^{2}-4=0');
  });
});

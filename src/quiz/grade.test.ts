import { describe, expect, it } from 'vitest';
import { builtinLessons } from '../lessons/builtin';
import { equivalent } from './equivalent';
import { gradeExercise, gradeFree, gradeMath, mcAnswerIndex, tfAnswer } from './grade';

describe('equivalent: the same value or function', () => {
  it.each([
    ['1/4', '\\frac{1}{4}'],
    ['0.25', '\\frac14'],
    ['\\dfrac{2}{8}', '\\frac{1}{4}'],
    ['8/12', '\\frac{2}{3}'],
    ['\\frac{n(n+1)}{2}', '(n^2+n)/2'],
    ['n(n+1)\\cdot\\frac{1}{2}', '\\frac{n(n+1)}{2}'],
    ['1+x', 'x+1'],
    ['\\frac{x^2-1}{x-1}', 'x+1'],
    ['\\left(x+1\\right)^{2}', 'x^2+2x+1'],
    ['e^{2x}', '\\exp(2x)'],
    ['\\sqrt{8}', '2\\sqrt{2}'],
    ['\\sqrt[3]{27}', '3'],
    ['\\sin^2(x)+\\cos^2 x', '1'],
    ['\\ln(e^{3})', '3'],
    ['|x|', '\\sqrt{x^2}'],
    ['2\\pi r', 'r\\times 2\\times\\pi'],
    ['5!', '120'],
    ['-x^2', '-(x^2)'],
    ['2^{-1}', '0.5'],
    ['xy', 'yx'],
  ])('%s = %s', (a, b) => expect(equivalent(a, b)).toBe(true));

  it.each([
    ['1/4', '1/5'],
    ['\\frac{1}{23}', '\\frac{12}{3}'],
    ['x^{12}', 'x^1 2'],
    ['\\sqrt{x^2}', 'x'],
    ['x+1', 'x-1'],
    ['\\ln(x^2)', '2\\ln x'],
    ['n(n+1)', '\\frac{n(n+1)}{2}'],
    ['-2^2', '4'],
    ['x', 'y'],
    ['', '0'],
    ['1+', '1'],
    ['\\unknown{1}', '1'],
    ['0.667', '\\frac{2}{3}'],
  ])('%s ≠ %s', (a, b) => expect(equivalent(a, b)).toBe(false));

  it('runs no code and gives up on oversized or deeply nested input', () => {
    expect(equivalent('constructor', '1')).toBe(false);
    expect(equivalent('('.repeat(5000) + '1' + ')'.repeat(5000), '1')).toBe(false);
    expect(equivalent('9^{9^{9^9}}', '1')).toBe(false);
  });
});

describe('answers v4.9.22 accepted (compared side by side on 2026-12-13)', () => {
  it.each([
    ['(1, 2)', '(1,2)'],
    ['1,2', '(1,2)'],
    ['(1,4/2)', '(1,2)'],
    ['\\left(1,2\\right)', '(1,2)'],
    ['\\lbrace1,2\\rbrace', '\\{1,2\\}'],
    ['\\{2,1\\}', '\\{1,2\\}'],
    ['\\left\\lbrack0,1\\right\\rbrack', '[0,1]'],
    ['2<x', 'x>2'],
    ['x\\gt2', 'x>2'],
    ['x\\geq 2', 'x\\ge2'],
    ['+\\infty', '\\infty'],
    ['\\imaginaryI', 'i'],
    ['1\\,000', '10^{3}'],
    ['1{,}000', '1000'],
    ['1e3', '10^{3}'],
    ['50\\%', '\\frac{1}{2}'],
    ['\\log_{10}10', '1'],
    ['\\log_2 8', '3'],
    ['\\log_{2}\\left(8\\right)', '3'],
    ['\\binom{3}{1}', '3'],
    ['boundary.', 'boundary'],
    ['\\text{boundary}', 'boundary'],
    ['\\mathrm{decreasing}', 'decreasing'],
  ])('%s is accepted for %s', (input, expected) => expect(equivalent(input, expected)).toBe(true));

  it.each([
    ['1\\,000', '0'],
    ['(2,1)', '(1,2)'],
    ['(0,1)', '[0,1]'],
    ['1,2', '[1,2]'],
    ['\\{1,1\\}', '\\{1,2\\}'],
    ['\\{1\\}', '\\{1,2\\}'],
    ['x<2', 'x>2'],
    ['x\\ge2', 'x>2'],
    ['-\\infty', '\\infty'],
    ['\\log_2 8', '\\log 8'],
    ['1 2', '12'],
    ['2e', '2'],
  ])('%s is still rejected for %s', (input, expected) => expect(equivalent(input, expected)).toBe(false));
});

describe('gradeMath (legacy gradeMath)', () => {
  const answers = Object.values(builtinLessons).flatMap((lesson) => lesson.quiz.filter((q) => q.type === 'math'));

  it('accepts the stated answer of every built-in math question', () => {
    expect(answers).toHaveLength(7);
    for (const q of answers) expect(gradeMath(String(q.answer), q), String(q.answer)).toBe(true);
  });

  it('uses 1e-4 tolerance only for numeric questions', () => {
    expect(gradeMath('0.66667', { answer: '8/12', numeric: true })).toBe(true);
    expect(gradeMath('0.66667', { answer: '8/12' })).toBe(false);
    expect(gradeMath('e-1', { answer: '1.718', numeric: true })).toBe(false);
  });

  it('accepts alternative answers and answer patterns', () => {
    expect(gradeMath('2', { answer: '1', altAnswers: ['2'] })).toBe(true);
    expect(gradeMath('3', { answer: '1', altAnswers: '2 || 3' })).toBe(true);
    expect(gradeMath('\\text{yes}', { answerRegex: '^yes$' })).toBe(true);
    expect(gradeMath('1', { answerRegex: '([' , answer: '2' })).toBe(false);
  });

  it('accepts any of the forms a math field reports', () => {
    expect(gradeMath(['\\mystery', 'x+1'], { answer: '1+x' })).toBe(true);
  });
});

describe('gradeFree and gradeExercise', () => {
  it('compares words as text, not as products of letters', () => {
    expect(gradeFree('  boundary ', { answer: 'boundary' })).toBe(true);
    expect(gradeFree('dnuobary', { answer: 'boundary' })).toBe(false);
    expect(gradeFree('the  mean', { answer: 'the mean' })).toBe(true);
    expect(gradeFree('', { answer: '' })).toBe(false);
    expect(gradeFree('Boundary.', { answerRegex: '^[Bb]oundary\\.?$' })).toBe(true);
  });

  it('grades the two built-in inline exercises', () => {
    expect(gradeExercise('\\frac{n^2+n}{2}', { answer: '\\frac{n(n+1)}{2}' })).toBe(true);
    expect(gradeExercise('1+x', { answer: 'x+1' })).toBe(true);
    expect(gradeExercise('x', { answer: 'x+1' })).toBe(false);
  });
});

describe('choice answers (legacy mlMCAnswerIndex and mlBoolAnswer)', () => {
  const options = ['Apple', 'Pear', 'Fig'];
  it.each([[2, 2], ['1', 1], ['c', 2], ['pear', 1], ['kiwi', undefined], [7, undefined]])('mc answer %j is option %j', (answer, index) => {
    expect(mcAnswerIndex({ options, answer })).toBe(index);
  });

  it.each([[true, true], ['False', false], ['yes', true], ['0', false], ['maybe', undefined]])('tf answer %j is %j', (answer, value) => {
    expect(tfAnswer({ answer })).toBe(value);
  });
});

// Found by comparing with v4.9.22: each of these was graded differently there, and wrongly here.
describe('math notation that was misread', () => {
  it.each([
    ['1\\frac{1}{2}', '\\frac{3}{2}'],
    ['-2\\frac{1}{4}', '-2.25'],
    ['1\\dfrac12x', '\\frac{3}{2}x'],
    ['\\sin^{-1}(x)', '\\arcsin(x)'],
    ['\\sin^{-1}x', '\\arcsin x'],
    ['\\cos^{-1}(x)', '\\arccos(x)'],
    ['tan^-1(x)', '\\arctan(x)'],
    ['1+2|x|', '2|x|+1'],
    ['3\\left|x\\right|', '|3x|'],
    ['1 000', '1000'],
    ['5.', '5'],
    ['x²+2x+1', 'x^2+2x+1'],
    ['(x+1)³', '(x+1)^3'],
    ['√x', '\\sqrt{x}'],
    ['√12', '2\\sqrt{3}'],
    ['∞', '\\infty'],
    ['(2, ∞)', '(2,\\infty)'],
    ['±2', '\\pm 2'],
    ['1e-3', '10^{-3}'],
    ['1.5E+3', '1500'],
    ['1\\ \\frac{1}{2}', '\\frac{3}{2}'],
    ['1\\,\\frac{1}{2}', '\\frac{3}{2}'],
  ])('%s is %s', (input, answer) => expect(gradeMath(input, { answer })).toBe(true));

  it.each([
    ['1\\frac{1}{2}', '\\frac{1}{2}'],
    ['x^2\\frac{1}{2}', 'x^{2.5}'],
    ['2\\frac{x}{3}', '2+\\frac{x}{3}'],
    ['\\sin^{-1}(x)', '\\frac{1}{\\sin x}'],
    ['\\sin^{-2}(x)', '\\arcsin(x)'],
    ['2 3', '6'],
    ['2 3', '23'],
    // LaTeX spacing commands separate numbers just as a typed space does.
    ['2\\ 3', '6'],
    ['2\\,3', '6'],
    ['2\\:3', '6'],
    ['2\\;3', '6'],
    ['2\\!3', '6'],
    ['2\\quad 3', '6'],
    ['2\\qquad3', '6'],
    ['1\\,\\frac{1}{2}', '\\frac{1}{2}'],
  ])('%s is not %s', (input, answer) => expect(gradeMath(input, { answer })).toBe(false));

  it('keeps the base and the argument apart when a space follows them', () => {
    expect(gradeMath('\\log_2 8', { answer: '3' })).toBe(true);
    expect(gradeMath('\\log_2 1024', { answer: '10' })).toBe(true);
    expect(gradeMath('\\frac 1 2', { answer: '0.5' })).toBe(true);
  });
});

// Gate A3 (ADR-0040): `notation: "ian"` grades the answer as an actuarial symbol.
describe('actuarial notation answers', () => {
  const PX = '<act-px x="x" t="5"></act-px>';
  const question = { type: 'math', notation: 'ian', answer: PX };

  it('grades a math question by the symbol, whichever way it was typed', () => {
    expect(gradeMath('{}_{5}p_{x}', question)).toBe(true);
    expect(gradeMath(['{}_5\\mathrm{p}_{ x }', 'p_x'], question)).toBe(true);
    expect(gradeMath('{}_{5}q_{x}', question)).toBe(false);
    expect(gradeMath('5', question)).toBe(false);
  });

  it('grades an inline exercise the same way, with alternative answers', () => {
    const exercise = { type: 'math', notation: 'ian', answer: PX, altAnswers: '<act-px x="x" t="6"></act-px>' };
    expect(gradeExercise('{}_{6}p_{x}', exercise)).toBe(true);
    expect(gradeExercise('{}_{7}p_{x}', exercise)).toBe(false);
  });

  it('does not read the symbol as arithmetic: the same letters are not a number', () => {
    // Without notation, p_x is compared as text and sampled as a function of p and x; nothing is accepted here.
    expect(gradeMath('{}_{5}p_{x}', { type: 'math', answer: PX })).toBe(false);
  });

  it('still takes an answer pattern', () => {
    expect(gradeMath('anything', { ...question, answerRegex: '^anything$' })).toBe(true);
  });

  it('leaves every other answer as it was', () => {
    expect(gradeMath('\\frac{1}{4}', { type: 'math', answer: '0.25' })).toBe(true);
    expect(gradeMath('\\frac{1}{4}', { type: 'math', notation: 'other', answer: '0.25' })).toBe(true);
  });
});

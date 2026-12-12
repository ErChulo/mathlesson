import { describe, expect, it } from 'vitest';
import { builtinLessons } from '../lessons/builtin';
import { gradeQuiz } from './gradeQuiz';

const quiz = builtinLessons.demo.quiz; // mc, tf, tf, math, free (no answer)
const perfect = { 0: 2, 1: true, 2: false, 3: '0', 4: 'Templates keep LaTeX readable.' };

describe('gradeQuiz (legacy submitQuiz)', () => {
  it('scores the auto-graded questions and records the free response', () => {
    const result = gradeQuiz(quiz, perfect);

    expect(result.items.map((item) => item.status)).toEqual(['correct', 'correct', 'correct', 'correct', 'recorded']);
    expect(result).toMatchObject({ correct: 4, gradeable: 4, pct: 100, grade: 'Excellent' });
    expect(result.items[0].message).toBe(quiz[0].feedback);
    expect(result.items[4].message).toContain('Recorded for review.');
  });

  it('counts a missing answer as wrong', () => {
    const result = gradeQuiz(quiz, { 0: 0, 2: false });

    expect(result.items.map((item) => item.status)).toEqual(['incorrect', 'missing', 'correct', 'missing', 'recorded']);
    expect(result).toMatchObject({ correct: 1, gradeable: 4, pct: 25, grade: 'Needs Review' });
    expect(result.items[0].message).toBe('Review this item.');
    expect(result.items[1].message).toBe('No answer selected.');
    expect(result.items[3].message).toBe('No answer entered.');
  });

  it.each([[9, 'Excellent'], [7, 'Good'], [5, 'Fair'], [4, 'Needs Review']])('%i of 10 is %s', (right, grade) => {
    const questions = Array.from({ length: 10 }, () => ({ type: 'tf', answer: true }));
    const answers = Object.fromEntries(questions.map((_, i) => [i, i < right]));

    expect(gradeQuiz(questions, answers).grade).toBe(grade);
  });

  it('auto-grades a free response that states an answer, and leaves unknown types ungraded', () => {
    const result = gradeQuiz([{ type: 'free', answer: 'boundary' }, { type: 'ranking' }], { 0: 'boundary' });

    expect(result.items.map((item) => item.status)).toEqual(['correct', 'ungraded']);
    expect(result).toMatchObject({ correct: 1, gradeable: 1 });
  });
});

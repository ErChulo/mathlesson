import { describe, expect, it } from 'vitest';
import { builtinLessons } from '../lessons/builtin';
import type { Lesson, QuizQuestion } from '../lessons/types';
import { findProblems } from './problems';

const lesson = (content: string, quiz: QuizQuestion[] = []): Lesson => ({
  schemaVersion: 'mathlesson.lesson.v1',
  title: 'T',
  audio: { src: '', label: '' },
  sections: [{ id: 's', label: '§1', content }],
  quiz,
});
const found = (content: string, quiz?: QuizQuestion[]) => findProblems(lesson(content, quiz), '');

describe('lesson diagnostics', () => {
  it.each([
    ['a script', '<script>x()</script>', /plain script tag, which does not run/i],
    ['a plot function registry', '<div data-plot="mine"></div>', /not available/],
    ['an exploration it cannot read', '<div data-explore="2d" data-fn="(x,p) => ("></div>', /cannot be drawn/],
    ['a statistics block without data', '<div class="stat-block" data-stat-type="summary" data-stat-config="{}"></div>', /numeric data/],
  ])('reports %s, with where it is', (_name, content, message) => {
    expect(found(content)).toEqual([expect.objectContaining({ where: '§1', message: expect.stringMatching(message) })]);
  });

  it('reports quiz questions that cannot be graded', () => {
    const problems = found('<p>x</p>', [
      { type: 'mc', stem: 'q', options: ['a', 'b'], answer: 7 },
      { type: 'tf', stem: 'q', answer: 'perhaps' },
      { type: 'math', stem: 'q', answer: '' },
      { type: 'essay', stem: 'q' },
      { type: 'free', stem: '' },
    ]);

    expect(problems.map((problem) => problem.where)).toEqual(['Question 1', 'Question 2', 'Question 3', 'Question 4', 'Question 5']);
  });

  it.each(Object.entries(builtinLessons))('finds nothing wrong with the built-in lesson %s', (key, builtin) => {
    expect(findProblems(builtin, key)).toEqual([]);
  });
});

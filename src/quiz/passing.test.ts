import { describe, expect, it } from 'vitest';
import type { Lesson } from '../lessons/types';
import { passState } from './passing';

const questions = Array.from({ length: 10 }, (_, i) => ({ type: 'tf', stem: `q${i}`, answer: true }));
const lesson = (quiz: unknown[] = questions) =>
  ({
    title: 'L',
    sections: [
      { id: 'a', label: 'One', content: '' },
      { id: 'b', label: 'Two', content: '' },
    ],
    quiz,
  }) as unknown as Lesson;
const answers = (right: number) => Object.fromEntries(Array.from({ length: 10 }, (_, i) => [i, i < right]));
const submitted = (right: number) => ({ submitted: true, answers: answers(right) });

describe('passing a lesson', () => {
  it('takes every section done and 70% on the quiz', () => {
    expect(passState(lesson(), ['a', 'b'], submitted(7))).toMatchObject({ passed: true, pct: 70, sectionsDone: 2, sectionsLeft: [] });
  });

  it('is not reached at 60%, nor with a section left', () => {
    expect(passState(lesson(), ['a', 'b'], submitted(6))).toMatchObject({ passed: false, quizPassed: false });
    expect(passState(lesson(), ['a'], submitted(10))).toMatchObject({ passed: false, quizPassed: true, sectionsLeft: ['Two'] });
  });

  it('is not reached before the quiz is submitted, so a retake takes it away', () => {
    expect(passState(lesson(), ['a', 'b'], { submitted: false, answers: answers(10) })).toMatchObject({ passed: false, quizPassed: false });
  });

  it('goes by the sections alone when no question can be graded', () => {
    for (const quiz of [[], [{ type: 'free', stem: 'Say something' }]]) {
      expect(passState(lesson(quiz), ['a', 'b'], { submitted: false, answers: {} })).toMatchObject({ passed: true, hasQuiz: false, pct: null });
    }
  });

  it('ignores marks left on sections the lesson no longer has', () => {
    expect(passState(lesson(), ['gone', 'a'], submitted(10))).toMatchObject({ passed: false, sectionsDone: 1 });
  });
});

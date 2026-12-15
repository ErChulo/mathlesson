import { describe, expect, it } from 'vitest';
import { encouragement } from './encouragement';
import type { QuizResult } from './gradeQuiz';
import { quizVerdict } from './verdict';

const result = (pct: number, gradeable = 5): QuizResult => ({
  items: [],
  correct: Math.round((pct / 100) * gradeable),
  gradeable,
  pct,
  grade: '',
});

describe('the quiz verdict: more words, and a bigger mark, the higher the grade', () => {
  it.each([
    [100, 'full', 'Full marks.'],
    [95, 'excellent', 'Excellent work.'],
    [90, 'excellent', 'Excellent work.'],
    [75, 'good', 'Well done.'],
    [70, 'good', 'Well done.'],
    [60, 'fair', 'Getting there.'],
    [50, 'fair', 'Getting there.'],
    [40, 'review', 'Keep going.'],
    [0, 'review', 'Keep going.'],
  ])('%i%% is %s: "%s"', (pct, tier, headline) => {
    expect(quizVerdict(result(pct))).toMatchObject({ tier, headline });
  });

  it('gives a line of words under every headline, and a seal only from "good" up', () => {
    for (const pct of [100, 90, 70, 50, 0]) {
      const verdict = quizVerdict(result(pct))!;
      expect(verdict.line.length).toBeGreaterThan(20);
      expect(verdict.seal).toBe(pct >= 70);
    }
  });

  it('says nothing when no question was graded', () => {
    expect(quizVerdict(result(0, 0))).toBeNull();
  });

  it('is kind about a low score, and does not make claims about the learner', () => {
    const { headline, line } = quizVerdict(result(10))!;
    expect(`${headline} ${line}`).toMatch(/retake|again|back through/i);
    expect(`${headline} ${line}`).not.toMatch(/fail|wrong|bad|stupid|should have/i);
  });
});

describe('encouragement after a wrong answer', () => {
  it('differs for the first three attempts, then settles', () => {
    const lines = [1, 2, 3].map(encouragement);
    expect(new Set(lines).size).toBe(3);
    expect(encouragement(4)).toBe(encouragement(3));
    expect(encouragement(40)).toBe(encouragement(3));
  });

  it('is never empty, and never repeats "Not quite", which the answer line says already', () => {
    for (const attempt of [0, 1, 2, 3, 9]) {
      expect(encouragement(attempt).length).toBeGreaterThan(15);
      expect(encouragement(attempt)).not.toMatch(/not quite/i);
    }
  });
});

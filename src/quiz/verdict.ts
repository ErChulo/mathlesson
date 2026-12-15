import type { QuizResult } from './gradeQuiz';

export type VerdictTier = 'full' | 'excellent' | 'good' | 'fair' | 'review';
export type Verdict = { tier: VerdictTier; headline: string; line: string; seal: boolean };

const VERDICTS: Record<VerdictTier, Omit<Verdict, 'tier'>> = {
  full: { headline: 'Full marks.', line: 'Every answer right. The lesson is yours.', seal: true },
  excellent: { headline: 'Excellent work.', line: 'You have this well in hand. A look at what you missed would finish it.', seal: true },
  good: { headline: 'Well done.', line: 'A solid result. Review the answers you missed and it will hold.', seal: true },
  fair: { headline: 'Getting there.', line: 'You have the shape of it. Look back at what you missed, then try again.', seal: false },
  review: {
    headline: 'Keep going.',
    line: 'Not there yet, and that is how learning goes. Read back through the answers, then retake it when you are ready.',
    seal: false,
  },
};

/** Words for a graded quiz, warmer and bigger the higher the grade. Null when nothing was graded. */
export function quizVerdict(result: QuizResult): Verdict | null {
  if (!result.gradeable) return null;
  const tier: VerdictTier =
    result.pct >= 100 ? 'full' : result.pct >= 90 ? 'excellent' : result.pct >= 70 ? 'good' : result.pct >= 50 ? 'fair' : 'review';
  return { tier, ...VERDICTS[tier] };
}

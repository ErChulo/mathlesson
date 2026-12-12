import type { Answers } from './gradeQuiz';

/** What is saved per lesson. The score is recomputed from it, never stored on its own. */
export type QuizState = { answers: Answers; submitted: boolean };

export const emptyQuizState: QuizState = { answers: {}, submitted: false };

export function isQuizState(value: unknown): value is QuizState {
  const candidate = value as Partial<QuizState> | null;
  return (
    Boolean(candidate) &&
    typeof candidate!.submitted === 'boolean' &&
    typeof candidate!.answers === 'object' &&
    candidate!.answers !== null &&
    Object.values(candidate!.answers).every((answer) => ['string', 'number', 'boolean'].includes(typeof answer))
  );
}

// The rule of passing a lesson in a student copy: every section done, and 70% on the quiz.
import type { Lesson } from '../lessons/types';
import { gradeQuiz } from './gradeQuiz';
import type { QuizState } from './quizState';

export const PASS_PCT = 70;

/** Worked out from the saved progress, so a retake takes a pass away until it is earned again. */
export function passState(lesson: Lesson, done: string[], quiz: QuizState) {
  const sectionsLeft = lesson.sections.filter((section) => !done.includes(section.id)).map((section) => section.label);
  const result = gradeQuiz(lesson.quiz, quiz.answers);
  // A lesson with nothing to grade is passed by reading it.
  const hasQuiz = result.gradeable > 0;
  const pct = hasQuiz && quiz.submitted ? result.pct : null;
  const quizPassed = !hasQuiz || (pct !== null && pct >= PASS_PCT);
  return {
    hasQuiz,
    pct,
    quizPassed,
    sectionsTotal: lesson.sections.length,
    sectionsDone: lesson.sections.length - sectionsLeft.length,
    sectionsLeft,
    passed: quizPassed && !sectionsLeft.length,
  };
}

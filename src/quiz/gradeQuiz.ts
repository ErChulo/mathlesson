// The scoring of v4.9.22 submitQuiz, as a pure function of the questions and the answers.
import type { QuizQuestion } from '../lessons/types';
import { gradeFree, gradeMath, mcAnswerIndex, tfAnswer } from './grade';

/** An option index (mc), true or false (tf), or text (math and free). */
export type Answer = string | number | boolean;
export type Answers = Record<number, Answer>;

export type ItemStatus = 'correct' | 'incorrect' | 'missing' | 'recorded' | 'ungraded';
export type ItemResult = { status: ItemStatus; message: string };
export type QuizResult = { items: ItemResult[]; correct: number; gradeable: number; pct: number; grade: string };

const HAS_ANSWER = ['answerRegex', 'answer_regex', 'regex', 'answerRegexes', 'acceptedRegex', 'acceptedRegexes', 'altAnswers', 'acceptedAnswers'];

function feedback(question: QuizQuestion, correct: boolean): string {
  const text = correct
    ? question.feedback || question.correctFeedback || 'Correct.'
    : question.wrongFeedback || question.incorrectFeedback || question.explanation || 'Review this item.';
  return String(text);
}

const graded = (question: QuizQuestion, correct: boolean): ItemResult => ({
  status: correct ? 'correct' : 'incorrect',
  message: feedback(question, correct),
});

function gradeItem(question: QuizQuestion, answer: Answer | undefined): ItemResult {
  const text = String(answer ?? '').trim();
  switch (question.type) {
    case 'mc':
      return answer === undefined ? { status: 'missing', message: 'No answer selected.' } : graded(question, answer === mcAnswerIndex(question));
    case 'tf':
      return answer === undefined ? { status: 'missing', message: 'No answer selected.' } : graded(question, answer === tfAnswer(question));
    case 'math':
      return text ? graded(question, gradeMath(text, question)) : { status: 'missing', message: 'No answer entered.' };
    case 'free':
      if (question.answer === undefined && !HAS_ANSWER.some((key) => question[key])) {
        return { status: 'recorded', message: `Recorded for review. ${feedback(question, true)}` };
      }
      return graded(question, gradeFree(text, question));
    default:
      return { status: 'ungraded', message: 'Question type is not auto-graded.' };
  }
}

function gradeName(pct: number): string {
  if (pct >= 90) return 'Excellent';
  if (pct >= 70) return 'Good';
  return pct >= 50 ? 'Fair' : 'Needs Review';
}

export function gradeQuiz(questions: QuizQuestion[], answers: Answers): QuizResult {
  const items = questions.map((question, index) => gradeItem(question, answers[index]));
  const gradeable = items.filter((item) => item.status !== 'recorded' && item.status !== 'ungraded').length;
  const correct = items.filter((item) => item.status === 'correct').length;
  const pct = gradeable ? Math.round((correct / gradeable) * 100) : 0;
  return { items, correct, gradeable, pct, grade: gradeName(pct) };
}

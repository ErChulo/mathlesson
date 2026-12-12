import type { Lesson } from '../../lessons/types';
import { gradeQuiz } from '../../quiz/gradeQuiz';
import type { QuizState } from '../../quiz/quizState';

export default function QuizBadge({ lesson, state }: { lesson: Lesson; state: QuizState }) {
  return <span className="quiz-badge"> {gradeQuiz(lesson.quiz, state.answers).pct}%</span>;
}

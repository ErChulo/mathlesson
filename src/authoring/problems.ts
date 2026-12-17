// What in a lesson will not show or cannot be graded, found with the player's own readers.
import { checkScript } from '../scripts/native';
import { prepareSection } from '../components/lesson/prepareSection';
import { readExploration } from '../explore/exploration';
import type { Lesson, QuizQuestion } from '../lessons/types';
import { mcAnswerIndex, tfAnswer } from '../quiz/grade';
import { compute, readConfig } from '../statistics/compute';

export type Problem = { where: string; message: string };

function sectionProblems(content: string, figuresKey: string, tables: unknown, plots: unknown): string[] {
  const messages: string[] = [];
  const { body } = new DOMParser().parseFromString(`<body>${content}`, 'text/html');
  if (body.querySelector('script:not([type^="text/x-"]):not([type="text/arquero"]):not([type="text/jsxgraph"])')) messages.push('It holds a plain script tag, which does not run. Use a chart, table or board block.');
  for (const slot of prepareSection(content, figuresKey, tables, plots).slots) {
    // Only the spelling is checked: a script is not run here.
    const script =
      slot.kind === 'board' && slot.code !== undefined
        ? { what: 'Geometry board', code: slot.code }
        : slot.kind === 'script-plot'
          ? { what: 'Chart', code: `return (${slot.code}\n)` }
          : slot.kind === 'arquero'
            ? { what: 'Arquero table', code: slot.isFunction ? `return (${slot.code}\n)` : slot.code }
            : undefined;
    if (script) {
      try {
        checkScript(script.code);
      } catch (cause) {
        messages.push(`${script.what}: ${(cause as Error).message}`);
      }
    }
    if (slot.kind === 'unsupported') messages.push(`${slot.label} is not available in this version.`);
    if (slot.kind === 'explore' && !readExploration(slot.attributes)) messages.push('An exploration cannot be drawn: check its function, ranges and parameters.');
    if (slot.kind === 'statistics') {
      try {
        compute(readConfig(slot.config));
      } catch (cause) {
        messages.push(`Statistics block: ${(cause as Error).message}`);
      }
    }
  }
  return messages;
}

function questionProblem(question: QuizQuestion): string | undefined {
  const type = question.type ?? '';
  if (!['mc', 'tf', 'math', 'free'].includes(type)) return `The type "${type}" is not graded.`;
  if (!(question.stem || question.stemHtml || question.preamble || question.preambleHtml)) return 'The question has no text.';
  if (type === 'mc' && mcAnswerIndex(question) === undefined) return 'No option is marked as correct.';
  if (type === 'tf' && tfAnswer(question) === undefined) return 'The answer is neither true nor false.';
  const hasAnswer = [question.answer, question.answerRegex, question.altAnswers, question.acceptedAnswers].some((value) => value !== undefined && value !== '');
  return type === 'math' && !hasAnswer ? 'There is no answer to compare with.' : undefined;
}

export function findProblems(lesson: Lesson, figuresKey: string): Problem[] {
  const sections = lesson.sections.flatMap((section, i) =>
    sectionProblems(section.content, figuresKey, lesson.tables, lesson.plots).map((message) => ({ where: section.label || `Section ${i + 1}`, message })),
  );
  const questions = lesson.quiz.flatMap((question, i) => {
    const message = questionProblem(question);
    return message ? [{ where: `Question ${i + 1}`, message }] : [];
  });
  return [...sections, ...questions];
}

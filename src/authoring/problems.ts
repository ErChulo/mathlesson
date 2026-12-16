// What in a lesson will not show or cannot be graded, found with the player's own readers.
import { checkBoardScript } from '../scripts/board';
import { runPlotFunction } from '../scripts/plot';
import { runTableFunction, runTableScript, Unsupported } from '../scripts/run';
import { prepareSection } from '../components/lesson/prepareSection';
import { readExploration } from '../explore/exploration';
import type { Lesson, QuizQuestion } from '../lessons/types';
import { mcAnswerIndex, tfAnswer } from '../quiz/grade';
import { compute, readConfig } from '../statistics/compute';

export type Problem = { where: string; message: string };

function sectionProblems(content: string, figuresKey: string, tables: unknown, plots: unknown): string[] {
  const messages: string[] = [];
  const { body } = new DOMParser().parseFromString(`<body>${content}`, 'text/html');
  if (body.querySelector('script:not([type^="text/x-"]):not([type="text/arquero"]):not([type="text/jsxgraph"])')) messages.push('It holds a script. Lesson scripts are not run.');
  for (const slot of prepareSection(content, figuresKey, tables, plots).slots) {
    const read = slot.kind === 'board' && slot.code !== undefined ? () => checkBoardScript(slot.code!) : slot.kind === 'script-plot' ? () => runPlotFunction(slot.code) : undefined;
    if (read) {
      try {
        read();
      } catch (cause) {
        if (!(cause instanceof Unsupported)) messages.push(`${slot.kind === 'board' ? 'Geometry board' : 'Chart'}: ${(cause as Error).message}`);
      }
    }
    if (slot.kind === 'arquero') {
      try {
        if (slot.isFunction) runTableFunction(slot.code);
        else runTableScript(slot.code);
      } catch (cause) {
        if (!(cause instanceof Unsupported)) messages.push(`Arquero table: ${(cause as Error).message}`);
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

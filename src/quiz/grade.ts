// Grading rules of v4.9.22 (gradeMath, gradeFreeResponse, the exercise widget, mlMCAnswerIndex,
// mlBoolAnswer). Differences from the baseline are listed in ADR-0019.
import type { QuizQuestion } from '../lessons/types';
import { EXACT_TOLERANCE, equivalent } from './equivalent';
import { gradeIan } from './ian';

const NUMERIC_TOLERANCE = 1e-4;
const MAX_PATTERN_INPUT = 500;

function list(raw: unknown): string[] {
  const items = Array.isArray(raw) ? raw : String(raw ?? '').split(/\s*\|\|\s*|\s*;;;\s*/);
  return items.map((item) => String(item ?? '').trim()).filter(Boolean);
}

/** The spellings an answer pattern is tried against. Never used for math comparison. */
function textVariants(value: string): string[] {
  const raw = value.trim();
  return [
    ...new Set(
      [
        raw,
        raw.replace(/\\left|\\right/g, ''),
        raw.replace(/\\(?:text|mathrm)\s*\{([^{}]*)\}/g, '$1'),
        raw.replace(/\\/g, ''),
        raw.replace(/\s+/g, ' '),
        raw.replace(/[{}]/g, ''),
      ].filter(Boolean),
    ),
  ];
}

function matchesPattern(inputs: string[], question: QuizQuestion): boolean {
  const patterns = list(
    question.answerRegex || question.answer_regex || question.regex || question.answerRegexes || question.acceptedRegex || question.acceptedRegexes,
  );
  const flags = String(question.answerRegexFlags || question.regexFlags || '').replace(/[^dgimsuvy]/g, '');
  const variants = inputs.filter((input) => input.length <= MAX_PATTERN_INPUT).flatMap(textVariants);
  return patterns.some((pattern) => {
    try {
      const expression = new RegExp(pattern, flags);
      return variants.some((variant) => {
        expression.lastIndex = 0;
        return expression.test(variant);
      });
    } catch {
      return false; // an invalid pattern matches nothing, as in v4.9.22
    }
  });
}

function matches(input: string | string[], question: QuizQuestion, tolerance: number): boolean {
  const inputs = (Array.isArray(input) ? input : [input]).map((value) => value.trim()).filter(Boolean);
  if (!inputs.length) return false;
  if (matchesPattern(inputs, question)) return true;
  const accepted = [
    ...list(question.altAnswers || question.alt || question.acceptedAnswers),
    ...(question.answer === undefined || question.answer === null ? [] : [String(question.answer)]),
  ];
  // Actuarial notation (ADR-0040): the answers are `act-*` elements, compared as symbols, not as arithmetic.
  if (question.notation === 'ian') return gradeIan(inputs, accepted);
  return accepted.some((expected) => inputs.some((value) => equivalent(value, expected, tolerance)));
}

/** A math question. A math field may report several forms of one answer. */
export function gradeMath(input: string | string[], question: QuizQuestion): boolean {
  return matches(input, question, question.numeric ? NUMERIC_TOLERANCE : EXACT_TOLERANCE);
}

/** A free-response question that has an answer or a pattern. */
export function gradeFree(input: string, question: QuizQuestion): boolean {
  return matches(input, question, EXACT_TOLERANCE);
}

/** An inline exercise: `data-answer` and its companion attributes. */
export function gradeExercise(input: string | string[], exercise: QuizQuestion): boolean {
  return matches(input, exercise, EXACT_TOLERANCE);
}

export function mcAnswerIndex(question: QuizQuestion): number | undefined {
  const options = Array.isArray(question.options) ? question.options.map((option) => String(option).trim().toLowerCase()) : [];
  const answer = String(question.answer ?? '').trim();
  let index = -1;
  if (/^\d+$/.test(answer)) index = Number(answer);
  else if (/^[a-z]$/i.test(answer) && answer.toLowerCase().charCodeAt(0) - 97 < options.length) index = answer.toLowerCase().charCodeAt(0) - 97;
  else index = options.indexOf(answer.toLowerCase());
  return index >= 0 && index < options.length ? index : undefined;
}

export function tfAnswer(question: QuizQuestion): boolean | undefined {
  const answer = String(question.answer).trim().toLowerCase();
  if (['true', 't', '1', 'yes'].includes(answer)) return true;
  if (['false', 'f', '0', 'no'].includes(answer)) return false;
  return undefined;
}

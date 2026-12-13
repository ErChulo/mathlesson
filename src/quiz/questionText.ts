// What a question shows, for the quiz and for a slide deck.
import type { QuizQuestion } from '../lessons/types';

// As v4.9.22 decides whether a stem is markup or text.
const RICH_STEM = /<\s*(div|section|article|figure|table|thead|tbody|tr|td|th|pre|svg|video|canvas|p|h[1-6]|ul|ol|li|blockquote|hr|span)\b/i;

export const escapeText = (text: string) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

export function stemHtml(question: QuizQuestion): string {
  const part = (html: unknown, plain: unknown) => {
    if (html !== undefined && html !== null) return String(html);
    const value = String(plain ?? '');
    const rich = Boolean(question.richStem || question.stemIsHTML) || RICH_STEM.test(value);
    return rich ? value : escapeText(value);
  };
  return [part(question.preambleHtml, question.preamble), part(question.stemHtml, question.stem)].filter(Boolean).join('\n');
}

export function questionOptions(question: QuizQuestion): Array<{ value: number | boolean; label: string }> {
  if (question.type === 'mc' && Array.isArray(question.options)) return question.options.map((option, i) => ({ value: i, label: String(option) }));
  if (question.type === 'tf') {
    return [
      { value: true, label: 'True' },
      { value: false, label: 'False' },
    ];
  }
  return [];
}

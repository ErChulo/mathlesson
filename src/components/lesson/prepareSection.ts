// Splits a section into sanitized HTML and the parts the app renders itself ("slots"). The slots
// are read from an inert document before sanitizing, then the whole document is sanitized.
import { figureNames } from '../../lessons/builtin/figureNames';
import type { QuizQuestion } from '../../lessons/types';
import { isBoardName, type BoardName } from '../../renderers/jsxgraph/boardNames';
import { sanitizeLessonHtml } from '../../security/sanitizeLesson';

export type Slot =
  | { kind: 'mermaid'; source: string }
  | { kind: 'demo-audio' }
  | { kind: 'explore'; attributes: Record<string, string> }
  | { kind: 'demo-canvas' }
  | { kind: 'statistics'; config: string }
  | { kind: 'figure'; figure: 'plots' | 'tables'; name: string }
  | { kind: 'arquero'; code: string; title?: string; isFunction?: boolean }
  | { kind: 'exercise'; exercise: QuizQuestion }
  | { kind: 'board'; board: BoardName; title: string; height: number }
  | { kind: 'unsupported'; label: string };

export type PreparedSection = { fragment: DocumentFragment; slots: Slot[] };

const SLOT = 'data-ml-slot';
const EXERCISE_ATTRIBUTES = [
  ['answer', 'answer'],
  ['altAnswers', 'alt-answers'],
  ['answerRegex', 'answer-regex'],
  ['answerRegexFlags', 'answer-regex-flags'],
  ['hint', 'hint'],
] as const;

/** `tables` is the lesson's own registry of table functions, as v4.9.22 saved it. */
export function prepareSection(content: string, figuresKey: string, tables?: unknown): PreparedSection {
  const functions = (typeof tables === 'object' && tables ? tables : {}) as Record<string, unknown>;
  const figures = Object.hasOwn(figureNames, figuresKey) ? figureNames[figuresKey] : undefined;
  const document = new DOMParser().parseFromString(`<body>${content}`, 'text/html');
  const { body } = document;
  const slots: Slot[] = [];

  body.querySelectorAll(`[${SLOT}]`).forEach((element) => element.removeAttribute(SLOT));

  const placeholder = (slot: Slot) => {
    const host = document.createElement('div');
    host.setAttribute('class', 'ml-slot');
    host.setAttribute(SLOT, String(slots.push(slot) - 1));
    return host;
  };
  const replace = (selector: string, toSlot: (element: Element) => Slot | null) => {
    body.querySelectorAll(selector).forEach((element) => {
      const slot = body.contains(element) ? toSlot(element) : null;
      if (slot) element.replaceWith(placeholder(slot));
    });
  };
  const titled = (kind: string, element: Element): Slot => {
    const title = element.getAttribute('data-title');
    return { kind: 'unsupported', label: title ? `${kind}: ${title}` : kind };
  };

  replace('pre.mermaid', (element) => ({ kind: 'mermaid', source: element.textContent?.trim() ?? '' }));
  replace('.stat-block[data-stat-type]', (element) => ({ kind: 'statistics', config: element.getAttribute('data-stat-config') ?? '{}' }));
  replace('[data-plot]', (element) => {
    const name = element.getAttribute('data-plot') ?? '';
    return figures?.plots.includes(name) ? { kind: 'figure', figure: 'plots', name } : titled('Chart', element);
  });
  replace('div[id]', (element) => {
    if (figures?.tables.includes(element.id)) return { kind: 'figure', figure: 'tables', name: element.id };
    const code = Object.hasOwn(functions, element.id) ? functions[element.id] : undefined;
    return typeof code === 'string' ? { kind: 'arquero', code, isFunction: true } : null;
  });
  replace('.aq-wrap', (element) => {
    const script = element.querySelector('script[type="text/arquero"]');
    // A wrapper around a table written out by hand stays as it is.
    if (!script && element.children.length) return null;
    const title = element.getAttribute('data-aq-title') || element.getAttribute('data-title') || 'Arquero table';
    return { kind: 'arquero', code: script?.textContent ?? '', title };
  });
  replace('[data-explore]', (element) => {
    if (!/^[23]d$/.test(element.getAttribute('data-explore') ?? '')) return titled('Interactive exploration', element);
    const attributes = Object.fromEntries([...element.attributes].flatMap((a) => (a.name.startsWith('data-') ? [[a.name, a.value]] : [])));
    return { kind: 'explore', attributes };
  });
  replace('.jsx-wrap, .jxgbox', (element) => {
    const board = element.getAttribute('data-init');
    // Inline code took precedence in v4.9.22. It is never run, so the board cannot be drawn.
    if (!isBoardName(board) || element.querySelector('script')) return titled('Geometry board', element);
    const height = Number.parseInt((element as HTMLElement).style.height, 10) || 360;
    return { kind: 'board', board, title: element.getAttribute('data-title') ?? '', height };
  });
  // A canvas is drawn by script, which lessons do not bring: only the demo's is known.
  replace('canvas', (element) => (element.id === 'demo-canvas' ? { kind: 'demo-canvas' } : { kind: 'unsupported', label: 'Canvas animation' }));
  // The demo lesson's player is its button's whole row; the app draws it.
  body.querySelectorAll('[id="demo-audio-play"]').forEach((button) => button.parentElement?.replaceWith(placeholder({ kind: 'demo-audio' })));

  // An exercise keeps its prompt; the app draws the answer controls from its data attributes.
  body.querySelectorAll('.exercise-widget').forEach((widget) => {
    widget.querySelectorAll('.exercise-input-row, .exercise-result, .exercise-hint, math-field, input, textarea, button').forEach((part) => part.remove());
    const data = (name: string) => widget.getAttribute(`data-${name}`);
    const exercise: QuizQuestion = { type: data('type') ?? 'math' };
    for (const [key, name] of EXERCISE_ATTRIBUTES) {
      const value = data(name);
      if (value !== null) exercise[key] = value;
    }
    const prompt = data('prompt');
    if (prompt && !widget.querySelector('.exercise-prompt')) {
      const element = document.createElement('div');
      element.setAttribute('class', 'exercise-prompt');
      element.textContent = prompt;
      widget.prepend(element);
    }
    widget.append(placeholder({ kind: 'exercise', exercise }));
  });

  // Wide tables scroll in a wrapper, so the table keeps its table semantics.
  body.querySelectorAll('table').forEach((table) => {
    const wrapper = document.createElement('div');
    wrapper.setAttribute('class', 'table-scroll');
    table.replaceWith(wrapper);
    wrapper.append(table);
  });

  return { fragment: sanitizeLessonHtml(body.innerHTML), slots };
}

// Splits a section into the lesson's own HTML and the parts the app renders itself ("slots"). The
// HTML is shown as written, as v4.9.22 showed it (ADR-0038); it is parsed where nothing runs.
import { figureNames } from '../../lessons/builtin/figureNames';
import type { QuizQuestion } from '../../lessons/types';
import { isBoardName, type BoardName } from '../../renderers/jsxgraph/boardNames';

export type Slot =
  | { kind: 'mermaid'; source: string }
  | { kind: 'demo-audio' }
  | { kind: 'explore'; attributes: Record<string, string> }
  | { kind: 'demo-canvas' }
  | { kind: 'statistics'; config: string }
  | { kind: 'figure'; figure: 'plots' | 'tables'; name: string }
  | { kind: 'script-plot'; code: string; title: string; height: number }
  | { kind: 'arquero'; code: string; title?: string; isFunction?: boolean }
  | { kind: 'exercise'; exercise: QuizQuestion }
  | { kind: 'board'; board?: BoardName; code?: string; title: string; height: number }
  | { kind: 'unsupported'; label: string };

export type PreparedSection = { fragment: DocumentFragment; slots: Slot[] };

const SLOT = 'data-ml-slot';
const EXERCISE_ATTRIBUTES = [
  ['answer', 'answer'],
  ['altAnswers', 'alt-answers'],
  ['answerRegex', 'answer-regex'],
  ['answerRegexFlags', 'answer-regex-flags'],
  ['hint', 'hint'],
  ['notation', 'notation'],
] as const;

/** `tables` is the lesson's own registry of table functions, as v4.9.22 saved it. */
export function prepareSection(content: string, figuresKey: string, tables?: unknown, plots?: unknown): PreparedSection {
  const saved = (registry: unknown, name: string) => {
    const code = typeof registry === 'object' && registry && Object.hasOwn(registry, name) ? (registry as Record<string, unknown>)[name] : undefined;
    return typeof code === 'string' ? code : undefined;
  };
  const heightOf = (element: Element) => Number.parseInt((element as HTMLElement).style.height || (element.getAttribute('data-height') ?? ''), 10) || 360;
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
    if (figures?.plots.includes(name)) return { kind: 'figure', figure: 'plots', name };
    const code = saved(plots, name);
    return code === undefined ? titled('Chart', element) : { kind: 'script-plot', code, title: element.getAttribute('data-title') ?? '', height: heightOf(element) };
  });
  replace('div[id]', (element) => {
    if (figures?.tables.includes(element.id)) return { kind: 'figure', figure: 'tables', name: element.id };
    const code = saved(tables, element.id);
    return code === undefined ? null : { kind: 'arquero', code, isFunction: true };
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
    // v4.9.22 sized a plot by the height in its style.
    const height = /(?:^|;)\s*height\s*:\s*(\d+(?:\.\d+)?)px/i.exec(element.getAttribute('style') ?? '')?.[1];
    return { kind: 'explore', attributes: height ? { ...attributes, 'data-height': height } : attributes };
  });
  replace('.jsx-wrap, .jxgbox', (element) => {
    const name = element.getAttribute('data-init');
    // Inline code took precedence over a named board in v4.9.22.
    const code = element.querySelector('script[type="text/jsxgraph"]')?.textContent?.trim();
    const title = element.getAttribute('data-title') || element.getAttribute('data-jsx') || '';
    if (code) return { kind: 'board', code, title, height: heightOf(element) };
    return isBoardName(name) ? { kind: 'board', board: name, title, height: heightOf(element) } : titled('Geometry board', element);
  });
  // The demo lesson's animation is the app's; a lesson's own canvas is left for its scripts.
  replace('canvas#demo-canvas', () => ({ kind: 'demo-canvas' }));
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

  // A template's content has no window: nothing loads or runs until the section is on the page,
  // and a script tag parsed this way never runs, as with v4.9.22's innerHTML.
  const template = window.document.createElement('template');
  template.innerHTML = body.innerHTML;
  return { fragment: template.content, slots };
}

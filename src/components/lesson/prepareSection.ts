// Splits a section into sanitized HTML and the parts the app renders itself ("slots"). The slots
// are read from an inert document before sanitizing, then the whole document is sanitized.
import type { LessonFigures, LessonTable } from '../../lessons/builtin/figures';
import type { PlotlySource } from '../../renderers/plotly/plotlyAdapter';
import { sanitizeLessonHtml } from '../../security/sanitizeLesson';

export type Slot =
  | { kind: 'mermaid'; source: string }
  | { kind: 'plot'; source: PlotlySource }
  | { kind: 'table'; table: LessonTable }
  | { kind: 'unsupported'; label: string };

export type PreparedSection = { fragment: DocumentFragment; slots: Slot[] };

const SLOT = 'data-ml-slot';

export function prepareSection(content: string, figures: LessonFigures): PreparedSection {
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
  replace('[data-plot]', (element) => {
    const key = element.getAttribute('data-plot') ?? '';
    const source = figures.plots && Object.hasOwn(figures.plots, key) ? figures.plots[key] : undefined;
    return source ? { kind: 'plot', source } : titled('Chart', element);
  });
  replace('div[id]', (element) =>
    figures.tables && Object.hasOwn(figures.tables, element.id) ? { kind: 'table', table: figures.tables[element.id] } : null,
  );
  replace('[data-explore]', (element) => titled('Interactive exploration', element));
  replace('.jsx-wrap, .jxgbox', (element) => titled('Geometry board', element));
  replace('canvas', () => ({ kind: 'unsupported', label: 'Canvas animation' }));
  replace('[id="demo-audio-play"]', () => ({ kind: 'unsupported', label: 'Audio player' }));

  // An exercise keeps its prompt; only the answer controls are missing (gate M5).
  body.querySelectorAll('.exercise-widget').forEach((widget) => {
    widget.querySelectorAll('.exercise-input-row, .exercise-result, .exercise-hint').forEach((part) => part.remove());
    widget.append(placeholder({ kind: 'unsupported', label: 'Answer checking for this exercise' }));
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

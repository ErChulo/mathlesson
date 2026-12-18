// What the editor writes for the author's IAN components (npm actuarial-symbols, ADR-0039), and what
// it lets the author choose. Tag names and attributes are the library's; a test holds the tag list equal
// to the library's own. Only attributes named here are ever written, so no value becomes a handler.
import { escapeHtml } from './snippets';

export type ActuarialValues = Record<string, string | boolean>;
export type ActuarialField = {
  name: string;
  label: string;
  kind: 'text' | 'flag' | 'choice';
  /** For a choice, the values; the first is "none" when it is empty. */
  options?: readonly string[];
  hint?: string;
};
export type ActuarialSymbol = {
  tag: string;
  label: string;
  meaning: string;
  fields: ActuarialField[];
  /** What is written between the tags, when the symbol has content rather than attributes. */
  content?: { label: string };
  sample: ActuarialValues;
};

const text = (name: string, label: string, hint?: string): ActuarialField => ({ name, label, kind: 'text', hint });
const flag = (name: string, label: string): ActuarialField => ({ name, label, kind: 'flag' });

/** The ten shorthand elements read the same members (index.d.ts, ActShorthand). */
const SHORTHAND: ActuarialField[] = [
  text('x', 'Status or age (lower right)', 'x, xy, or a roof: \\overanglebracket{xy}'),
  text('n', 'Term, inside an angle (lower right)', 'n'),
  text('t', 'Duration (lower left)'),
  text('m', 'Deferral, when there is no duration (lower left)'),
  text('top', 'Upper left'),
  text('ur', 'Upper right, such as (12)'),
  text('prefix', 'Outer prefix, such as P, V or W'),
  flag('due', 'Annuity due (two dots)'),
  flag('continuous', 'Continuous payment (bar)'),
  flag('paidup', 'Paid-up (tilde)'),
  flag('ring', 'Complete function (ring)'),
];

const shorthand = (tag: string, principal: string, meaning: string, sample: ActuarialValues): ActuarialSymbol => ({
  tag,
  label: `${principal}: ${meaning.replace(/\.$/, '')}`,
  meaning: meaning.replace(/\.$/, ''),
  fields: SHORTHAND,
  sample,
});

export const ACTUARIAL_SYMBOLS: readonly ActuarialSymbol[] = [
  shorthand('act-ax', 'A', 'Life insurance present value.', { x: 'x', n: 'n' }),
  shorthand('act-annuity', 'a', 'Life annuity present value.', { x: 'x', n: 'n', due: true }),
  shorthand('act-sx', 's', 'Accumulated annuity value.', { x: 'x', n: 'n' }),
  shorthand('act-ex', 'E', 'Pure endowment factor.', { x: 'x', n: 'n' }),
  shorthand('act-px', 'p', 'Survival probability.', { x: 'x', t: 't' }),
  shorthand('act-qx', 'q', 'Mortality probability.', { x: 'x', t: 't' }),
  shorthand('act-lx', 'l', 'Lives surviving to age x.', { x: 'x' }),
  shorthand('act-dx', 'd', 'Deaths between x and x + 1.', { x: 'x' }),
  shorthand('act-vx', 'V', 'Benefit reserve.', { x: 'x', t: 't' }),
  shorthand('act-wx', 'W', 'Paid-up insurance benefit.', { x: 'x' }),
  {
    tag: 'act-symb',
    label: 'Any symbol: the four-corner grid',
    meaning: 'Actuarial symbol',
    fields: [
      text('principal', 'Central symbol, such as A, a or V', 'A'),
      text('ul', 'Upper left: deferral or precedence'),
      text('ll', 'Lower left: duration or deferred period'),
      text('ur', 'Upper right: frequency, such as (m)'),
      text('lr', 'Lower right: status, or an angle such as x:\\angln'),
      { name: 'accent', label: 'Accent', kind: 'choice', options: ['', 'due', 'bar', 'tilde', 'ring'] },
      text('prefix', 'Outer prefix, such as P, V or W'),
    ],
    sample: { principal: 'A', ll: 't', lr: 'x:\\angln', ur: '(m)', accent: 'bar' },
  },
  {
    tag: 'act-twolet',
    label: 'Two-letter symbol, such as (Ia)',
    meaning: 'Two-letter symbol',
    fields: [
      text('first', 'First letter', 'I'),
      text('second', 'Second letter', 'a'),
      { name: 'accent', label: 'Accent on the second letter', kind: 'choice', options: ['', 'bar', 'due'] },
    ],
    sample: { first: 'I', second: 'a', accent: 'due' },
  },
  { tag: 'act-angl', label: 'Actuarial angle', meaning: 'Actuarial angle', fields: [], content: { label: 'Duration inside the angle' }, sample: { content: 'n' } },
  { tag: 'act-roof', label: 'Joint-life roof', meaning: 'Joint status', fields: [], content: { label: 'The status under the roof' }, sample: { content: 'xy' } },
  {
    tag: 'act-preced',
    label: 'Precedence number above or below a status',
    meaning: 'Precedence',
    fields: [
      { name: 'pos', label: 'Side', kind: 'choice', options: ['top', 'bottom'] },
      text('num', 'Precedence number', '1'),
    ],
    content: { label: 'The status' },
    sample: { pos: 'top', num: '1', content: 'x' },
  },
];

export const findSymbol = (tag: string) => ACTUARIAL_SYMBOLS.find((symbol) => symbol.tag === tag);

const PARTS: Record<string, string> = {
  x: 'status', n: 'term', t: 'duration', m: 'deferral', top: 'upper left', ur: 'upper right', prefix: 'prefix',
  principal: 'symbol', ul: 'upper left', ll: 'lower left', lr: 'lower right', accent: 'accent', first: 'first', second: 'second', num: 'precedence',
};
const FLAGS: Record<string, string> = { due: 'due', continuous: 'continuous', paidup: 'paid-up', ring: 'complete' };

const present = (value: string | boolean | undefined): value is string => typeof value === 'string' && value.trim() !== '';

/** The symbol in words, for a screen reader: the library gives its elements no name of their own. */
export function spokenLabel(tag: string, values: ActuarialValues): string {
  const symbol = findSymbol(tag);
  if (!symbol) return '';
  const content = present(values.content) ? values.content.trim() : '';
  if (tag === 'act-angl' || tag === 'act-roof') return `${symbol.meaning} ${content}`.trim();
  if (tag === 'act-preced') return `Status ${content}, precedence ${present(values.num) ? values.num.trim() : ''} ${values.pos === 'bottom' ? 'below' : 'above'}`.replace(/ +/g, ' ');
  const spoken = symbol.fields
    .filter((field) => field.kind !== 'flag' && present(values[field.name]))
    .map((field) => `${PARTS[field.name] ?? field.name} ${String(values[field.name]).trim()}`);
  const flags = symbol.fields.filter((field) => field.kind === 'flag' && values[field.name] === true).map((field) => FLAGS[field.name]);
  return [symbol.meaning, ...spoken, ...flags].join(', ');
}

/** The element for one symbol, written inline (no line breaks), with its text escaped. */
export function actuarialHtml(tag: string, values: ActuarialValues): string {
  const symbol = findSymbol(tag);
  if (!symbol) throw new Error(`Unknown actuarial symbol: ${tag}`);
  const attributes = symbol.fields.flatMap((field) => {
    const value = values[field.name];
    if (field.kind === 'flag') return value === true ? [field.name] : [];
    return present(value) ? [`${field.name}="${escapeHtml(value.trim())}"`] : [];
  });
  const label = present(values.label) ? values.label.trim() : spokenLabel(tag, values);
  const inside = symbol.content && present(values.content) ? escapeHtml(values.content.trim()) : '';
  return `<${tag}${[...attributes, 'role="img"', `aria-label="${escapeHtml(label)}"`].map((one) => ` ${one}`).join('')}>${inside}</${tag}>`;
}

/** A macro string, drawn by `act-math`. The label is optional: a macro read aloud is only backslashes. */
export function macroHtml(macro: string, label = ''): string {
  if (!macro.trim()) throw new Error('Type a macro first, or choose one from the list.');
  const named = label.trim() ? ` role="img" aria-label="${escapeHtml(label.trim())}"` : '';
  return `<act-math${named}>${escapeHtml(macro.trim())}</act-math>`;
}

/** The name of one component found in a section, for the Code Blocks list. */
export function nameOfComponent(element: Element): string {
  if (element.localName === 'act-math') return element.textContent?.trim() || 'Macro';
  const values: ActuarialValues = { content: element.textContent ?? '' };
  for (const name of element.getAttributeNames()) values[name] = element.getAttribute(name) === '' && name in FLAGS ? true : (element.getAttribute(name) ?? '');
  return spokenLabel(element.localName, values) || element.localName;
}

/** The tag and field values of one `act-*` element written by `actuarialHtml`, to edit it again. Null for anything else. */
export function valuesOfMarkup(markup: string): { tag: string; values: ActuarialValues } | null {
  const element = new DOMParser().parseFromString(`<body>${markup}`, 'text/html').body.firstElementChild;
  const symbol = element ? findSymbol(element.localName) : undefined;
  if (!element || !symbol) return null;
  const values: ActuarialValues = { content: element.textContent ?? '' };
  for (const field of symbol.fields) {
    values[field.name] = field.kind === 'flag' ? element.hasAttribute(field.name) : (element.getAttribute(field.name) ?? '');
  }
  return { tag: symbol.tag, values };
}

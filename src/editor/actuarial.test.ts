// Gate A2 (ADR-0039): what the editor writes for the author's IAN components.
import 'actuarial-symbols';
import { renderTex } from 'actuarial-symbols/parser';
import { describe, expect, it } from 'vitest';
import { ACTUARIAL_TAGS } from '../renderers/actuarial/tags';
import { ACTUARIAL_SYMBOLS, actuarialHtml, macroHtml, spokenLabel } from './actuarial';
import { ACTUARIAL_MACROS } from './actuarialMacros';
import { insertAt, insertInline } from './insert';

const parse = (html: string) => new DOMParser().parseFromString(`<body>${html}`, 'text/html').body;

describe('the catalogue of symbols', () => {
  it('offers every tag of the library: the macro field is act-math', () => {
    expect([...ACTUARIAL_SYMBOLS.map((symbol) => symbol.tag), 'act-math'].sort()).toEqual([...ACTUARIAL_TAGS].sort());
  });

  it.each(ACTUARIAL_SYMBOLS)('$tag: its sample is drawn by the library, as one element', ({ tag, sample }) => {
    const body = parse(actuarialHtml(tag, sample));
    expect(body.children).toHaveLength(1);
    const element = body.firstElementChild as HTMLElement;
    expect(element.localName).toBe(tag);
    document.body.replaceChildren(document.importNode(element, true));
    const drawn = document.body.firstElementChild as HTMLElement;
    expect(drawn.shadowRoot?.innerHTML ?? '').not.toBe('');
    expect(drawn.shadowRoot?.innerHTML).not.toContain('class="err"');
  });

  it.each(ACTUARIAL_SYMBOLS)('$tag: names itself for a screen reader, which the library does not do', ({ tag, sample }) => {
    const element = parse(actuarialHtml(tag, sample)).firstElementChild!;
    expect(element.getAttribute('role')).toBe('img');
    expect(element.getAttribute('aria-label')).toBe(spokenLabel(tag, sample));
    expect(element.getAttribute('aria-label')!.length).toBeGreaterThan(3);
  });
});

describe('what is written', () => {
  it('writes a symbol from its attributes, leaving out what is empty or false', () => {
    const html = actuarialHtml('act-annuity', { x: 'x', n: 'n', t: '', due: true, continuous: false, ur: '(12)' });
    const element = parse(html).firstElementChild!;
    expect(element.getAttributeNames().filter((name) => !['role', 'aria-label'].includes(name))).toEqual(['x', 'n', 'ur', 'due']);
    expect(element.getAttribute('due')).toBe('');
    expect(element.getAttribute('ur')).toBe('(12)');
  });

  it('describes a symbol in words, and lets the author replace that', () => {
    expect(spokenLabel('act-annuity', { x: 'x', n: 'n', due: true })).toBe('Life annuity present value, status x, term n, due');
    expect(parse(actuarialHtml('act-ax', { x: 'x', label: 'Whole life insurance' })).firstElementChild!.getAttribute('aria-label')).toBe('Whole life insurance');
  });

  it('puts the content of an angle, a roof or a precedence between the tags', () => {
    expect(parse(actuarialHtml('act-angl', { content: 'n' })).firstElementChild!.textContent).toBe('n');
    const preced = parse(actuarialHtml('act-preced', { pos: 'bottom', num: '2', content: 'y' })).firstElementChild!;
    expect(preced.getAttribute('pos')).toBe('bottom');
    expect(preced.textContent).toBe('y');
  });

  it('escapes what the author types, in attributes and in content', () => {
    const hostile = '"><img src=x onerror=alert(1)>';
    const body = parse(actuarialHtml('act-ax', { x: hostile, label: hostile }) + actuarialHtml('act-angl', { content: '<script>alert(1)</script>' }));
    expect(body.querySelector('img, script')).toBeNull();
    expect(body.firstElementChild!.getAttribute('x')).toBe(hostile);
    expect(body.firstElementChild!.getAttribute('aria-label')).toBe(hostile);
    expect(body.lastElementChild!.textContent).toBe('<script>alert(1)</script>');
  });

  it('writes only the attributes the symbol has: no handlers, and no other tag', () => {
    const element = parse(actuarialHtml('act-ax', { x: 'x', onclick: 'alert(1)', style: 'position:fixed' })).firstElementChild!;
    expect(element.hasAttribute('onclick')).toBe(false);
    expect(element.hasAttribute('style')).toBe(false);
    expect(() => actuarialHtml('img', { x: 'x' })).toThrow(/Unknown actuarial symbol/);
    expect(() => actuarialHtml('act-math', { x: 'x' })).toThrow(/Unknown actuarial symbol/);
  });

  it('writes a macro as act-math, and refuses an empty one', () => {
    const element = parse(macroHtml('\\Ax{\\termxn} < 1', 'Term insurance')).firstElementChild!;
    expect(element.localName).toBe('act-math');
    expect(element.textContent).toBe('\\Ax{\\termxn} < 1');
    expect(element.getAttribute('aria-label')).toBe('Term insurance');
    expect(parse(macroHtml('\\angln')).firstElementChild!.hasAttribute('aria-label')).toBe(false);
    expect(() => macroHtml('  ')).toThrow(/macro/i);
  });
});

describe('the macro list', () => {
  const rows = ACTUARIAL_MACROS.flatMap((group) => group.rows);
  it('has the library macros', () => expect(rows.length).toBeGreaterThanOrEqual(40));
  it.each(rows.map((row) => [row.name, row.sample]))('%s: its sample renders without an error', (_name, sample) => {
    expect(renderTex(sample)).not.toContain('class="err"');
  });
});

describe('inserting inline', () => {
  it('puts a symbol at the cursor inside a paragraph, with no line breaks', () => {
    expect(insertInline('<p>the  is paid</p>', 7, '<act-ax></act-ax>')).toBe('<p>the <act-ax></act-ax> is paid</p>');
    expect(insertAt('<p>a</p>', 8, '<act-ax></act-ax>')).toContain('\n');
  });
});

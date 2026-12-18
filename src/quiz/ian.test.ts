// Gate A3 (ADR-0040): an answer in actuarial notation is compared as a symbol, not as arithmetic.
// The TeX forms are what MathLive 0.111.4 reports (the spike behind the ADR): it keeps what was typed,
// puts a prefix's subscript before its superscript, and tells `\bar` from `\overline`.
import { describe, expect, it } from 'vitest';
import { gradeIan, ianFromMarkup, parseIanTex, sameSymbol } from './ian';

const expected = (markup: string) => {
  const symbol = ianFromMarkup(markup);
  if (!symbol) throw new Error(`not a symbol: ${markup}`);
  return symbol;
};
const accepts = (markup: string, entry: string) => expect(gradeIan([entry], [markup]), entry).toBe(true);
const refuses = (markup: string, entry: string) => expect(gradeIan([entry], [markup]), entry).toBe(false);

describe('what the author wrote', () => {
  it('reads each shorthand element into the same fields as act-symb', () => {
    expect(expected('<act-px x="x" t="5"></act-px>')).toEqual({ principal: 'p', accent: '', prefix: '', ul: '', ll: '5', ur: '', lr: 'x' });
    expect(expected('<act-annuity x="x" n="n" due ur="(12)"></act-annuity>')).toMatchObject({ principal: 'a', accent: 'due', ur: '(12)', lr: 'x:\\angl{n}' });
    expect(expected('<act-ax top="1" x="x"></act-ax>')).toMatchObject({ principal: 'A', ul: '1', lr: 'x' });
    expect(expected('<act-lx x="x"></act-lx>').principal).toBe('l');
  });

  it('takes the accent the library would draw when several are set: the last of due, continuous, paidup, ring', () => {
    expect(expected('<act-ax x="x" due continuous></act-ax>').accent).toBe('bar');
    expect(expected('<act-ax x="x" paidup ring></act-ax>').accent).toBe('ring');
  });

  it('reads act-symb and a two-letter symbol', () => {
    expect(expected('<act-symb principal="A" ll="t" lr="x:\\angln" ur="(m)" accent="bar"></act-symb>')).toEqual({
      principal: 'A', accent: 'bar', prefix: '', ul: '', ll: 't', ur: '(m)', lr: 'x:\\angl{n}',
    });
    expect(expected('<act-twolet first="I" second="a" accent="due"></act-twolet>')).toMatchObject({ principal: '(Ia)', accent: 'due' });
  });

  it('is nothing for what is not one symbol', () => {
    expect(ianFromMarkup('<p>text</p>')).toBeNull();
    expect(ianFromMarkup('<act-math>\\Ax{x}</act-math>')).toBeNull();
    expect(ianFromMarkup('')).toBeNull();
  });
});

describe('what the student typed', () => {
  it('reads the four corners, in any order, and an empty prefix group', () => {
    const want = { principal: 'A', accent: '', prefix: '', ul: '1', ll: 't', ur: '(m)', lr: 'x' };
    for (const tex of ['{}_{t}^{1}A_{x}^{(m)}', '{}^{1}_{t}A^{(m)}_{x}', '{}^{1}{}_{t}A_{x}^{(m)}', '_{t}^{1}A_{x}^{(m)}', '{}_t^1 A_x^{(m)}', '{} _{ t } ^{ 1 } A _{ x } ^{ (m) }']) {
      expect(parseIanTex(tex), tex).toEqual(want);
    }
  });

  it('reads the accents MathLive keeps apart', () => {
    expect(parseIanTex('\\ddot{a}_{x}')?.accent).toBe('due');
    expect(parseIanTex('\\bar{A}_{x}')?.accent).toBe('bar');
    expect(parseIanTex('\\overline{A}_{x}')?.accent).toBe('bar');
    expect(parseIanTex('\\tilde{A}_{x}')?.accent).toBe('tilde');
    expect(parseIanTex('\\mathring{e}_{x}')).toMatchObject({ accent: 'ring', principal: 'e' });
  });

  it('writes the angle one way, whichever way it was typed', () => {
    for (const angle of ['\\overline{n|}', '\\overline{n\\vert}', '\\overline{n\\mid}', '\\angl{n}', '\\angln', '\\actuarialangle{n}', '\\overline{ n | }']) {
      expect(parseIanTex(`A_{x:${angle}}`)?.lr, angle).toBe('x:\\angl{n}');
    }
  });

  it('reads \\ell as l, a \\mathrm letter, and a two-letter symbol', () => {
    expect(parseIanTex('\\ell_{x}')?.principal).toBe('l');
    expect(parseIanTex('\\mathrm{A}_{x}')?.principal).toBe('A');
    expect(parseIanTex('\\left(Ia\\right)_{x:\\overline{n|}}')).toMatchObject({ principal: '(Ia)', lr: 'x:\\angl{n}' });
    expect(parseIanTex('(Ia)_{x}')?.principal).toBe('(Ia)');
  });

  it('reads a mark over or under a status the same however it was written', () => {
    for (const mark of ['\\overset{1}{x}', '\\stackrel{1}{x}', '\\firsttop{x}', '\\nthtop{1}{x}']) {
      expect(parseIanTex(`A_{${mark}:\\overline{n|}}`)?.lr, mark).toBe('\\top{1}{x}:\\angl{n}');
    }
    expect(parseIanTex('A_{\\underset{2}{y}}')?.lr).toBe('\\bot{2}{y}');
    expect(parseIanTex('A_{\\secondbottom{y}}')?.lr).toBe('\\bot{2}{y}');
  });

  it('is nothing for what is not a symbol, and never throws', () => {
    for (const tex of ['', '   ', 'x+1', '\\frac{1}{2}', 'AB_{x}', 'A_{x}_{y}', 'A^{1}^{2}', 'A_{x', 'A_{x}}', '\\ddot{ab}_{x}', '5', '\\sqrt{A}_{x}', 'A_x B', '{}_{t}', 'A'.repeat(600)]) {
      expect(parseIanTex(tex), tex).toBeNull();
    }
  });

  it('treats an unfilled placeholder as empty, so a half-made symbol still reads', () => {
    expect(parseIanTex('{}_{\\placeholder{}}A_{x}')).toMatchObject({ principal: 'A', ll: '', lr: 'x' });
    expect(parseIanTex('A_{\\placeholder{}}')).toMatchObject({ lr: '' });
  });
});

describe('grading a symbol', () => {
  it('accepts the survival probability however it is written', () => {
    const e = '<act-px x="x" t="5"></act-px>';
    for (const entry of ['{}_{5}p_{x}', '{}_5p_x', '_{5}p_{x}', '{}_{5}\\mathrm{p}_{x}', ' {}_{ 5 }  p_{ x } ']) accepts(e, entry);
  });

  it('refuses a wrong letter, corner, value or accent', () => {
    const e = '<act-px x="x" t="5"></act-px>';
    for (const entry of ['p_{x}', '{}_{5}q_{x}', '{}_{5}p_{y}', '{}_{4}p_{x}', '{}^{5}p_{x}', '{}_{5}p^{x}', '\\bar{p}_{x}', '{}_{5}p_{x}^{1}', '{}_{5}P_{x}']) refuses(e, entry);
  });

  it('accepts an annuity due with its frequency, and no other accent', () => {
    const e = '<act-annuity x="x" n="n" due ur="(12)"></act-annuity>';
    for (const entry of ['\\ddot{a}_{x:\\overline{n|}}^{(12)}', '\\ddot{a}^{(12)}_{x:\\angl{n}}', '\\ddot{a}_{x:\\angln}^{(12)}', '\\ddot{a}_{x:\\actuarialangle{n}}^{(12)}']) accepts(e, entry);
    for (const entry of ['a_{x:\\overline{n|}}^{(12)}', '\\bar{a}_{x:\\overline{n|}}^{(12)}', '\\ddot{a}_{x:\\overline{n}}^{(12)}', '\\ddot{a}_{n:x}^{(12)}', '\\ddot{a}_{x:\\overline{n|}}', '\\ddot{a}_{x:\\overline{m|}}^{(12)}']) refuses(e, entry);
  });

  it('keeps the order of a status: xy is not yx', () => {
    const e = '<act-ax x="xy"></act-ax>';
    accepts(e, 'A_{xy}');
    refuses(e, 'A_{yx}');
  });

  it('accepts the term insurance written with the 1 over the status, by either spelling', () => {
    const e = '<act-ax x="\\firsttop{x}" n="n"></act-ax>';
    for (const entry of ['A_{\\overset{1}{x}:\\overline{n|}}', 'A_{\\firsttop{x}:\\angln}', 'A_{\\stackrel{1}{x}:\\overline{n|}}']) accepts(e, entry);
    refuses(e, 'A^{1}_{x:\\overline{n|}}');
    refuses(e, 'A_{\\underset{1}{x}:\\overline{n|}}');
  });

  it('accepts a two-letter symbol', () => {
    const e = '<act-symb principal="(Ia)" lr="x:\\angln"></act-symb>';
    accepts(e, '\\left(Ia\\right)_{x:\\overline{n|}}');
    refuses(e, '\\left(Is\\right)_{x:\\overline{n|}}');
  });

  it('takes any of several accepted answers, and any of the forms a field reports', () => {
    const answers = ['<act-ax x="x" n="n"></act-ax>', '<act-ax x="x" n="n" top="1"></act-ax>'];
    expect(gradeIan(['A^{1}_{x:\\overline{n|}}'], answers)).toBe(false);
    expect(gradeIan(['{}^{1}A_{x:\\overline{n|}}'], answers)).toBe(true);
    // MathLive reports a second, lossy form (ascii-math); a form that is no symbol does not spoil the first.
    expect(gradeIan(['A_{x:\\overline{n|}}', 'A_(x:)'], answers)).toBe(true);
  });

  it('is not right when there is nothing to read', () => {
    expect(gradeIan([], ['<act-ax x="x"></act-ax>'])).toBe(false);
    expect(gradeIan(['A_{x}'], [])).toBe(false);
    expect(gradeIan(['A_{x}'], ['not markup'])).toBe(false);
  });

  it('compares two symbols field by field', () => {
    expect(sameSymbol(expected('<act-ax x="x"></act-ax>'), expected('<act-symb principal="A" lr="x"></act-symb>'))).toBe(true);
    expect(sameSymbol(expected('<act-ax x="x"></act-ax>'), expected('<act-ax x="x" ring></act-ax>'))).toBe(false);
  });
});

// Gate A4 (ADR-0041): the roof over a joint status, and precedence on a status, can be answered.
describe('roofs and precedence', () => {
  const roof = '<act-ax x="\\overanglebracket{xy}" n="n"></act-ax>';

  it('reads the roof however it is spelled, by the student or by the author', () => {
    for (const mark of ['\\overgroup{xy}', '\\widehat{xy}', '\\overanglebracket{xy}', '\\group{xy}', '\\roof{xy}']) {
      expect(parseIanTex(`A_{${mark}:\\overline{n|}}`)?.lr, mark).toBe('\\roof{xy}:\\angl{n}');
    }
    expect(expected(roof).lr).toBe('\\roof{xy}:\\angl{n}');
  });

  it('tells a roof from a bar over the status, and from no mark', () => {
    expect(parseIanTex('A_{\\overline{xy}}')?.lr).toBe('\\joint{xy}');
    expect(parseIanTex('A_{\\joint{xy}}')?.lr).toBe('\\joint{xy}');
    expect(expected('<act-ax x="\\joint{xy}"></act-ax>').lr).toBe('\\joint{xy}');
    refuses(roof, 'A_{xy:\\overline{n|}}');
    refuses(roof, 'A_{\\overline{xy}:\\overline{n|}}');
    accepts(roof, 'A_{\\overgroup{xy}:\\overline{n|}}');
  });

  it('keeps the order and the extent of what is under the roof', () => {
    refuses(roof, 'A_{\\overgroup{yx}:\\overline{n|}}');
    refuses(roof, 'A_{\\overgroup{x}y:\\overline{n|}}');
    refuses(roof, 'A_{\\overgroup{xyz}:\\overline{n|}}');
  });

  it('reads a precedence number over or under a status, inside a roof as well', () => {
    const answer = '<act-ax x="\\overanglebracket{\\firsttop{x}\\secondbottom{y}}"></act-ax>';
    accepts(answer, 'A_{\\overgroup{\\overset{1}{x}\\underset{2}{y}}}');
    accepts(answer, 'A_{\\overgroup{\\firsttop{x}\\secondbottom{y}}}');
    refuses(answer, 'A_{\\overgroup{\\underset{1}{x}\\underset{2}{y}}}');
    refuses(answer, 'A_{\\overgroup{\\overset{2}{x}\\underset{2}{y}}}');
    refuses(answer, 'A_{\\overgroup{xy}}');
  });

  it('reads a precedence mark that the author wrote with a length', () => {
    accepts('<act-qx x="x" ur="" t="\\nthtop[0.6em]{2}{y}"></act-qx>', '{}_{\\overset{2}{y}}q_{x}');
  });

  it('is nothing for a roof that is empty, unclosed or inside another', () => {
    for (const tex of ['A_{\\overgroup{}}', 'A_{\\overgroup{xy}', 'A_{\\overgroup{\\overgroup{xy}}}']) expect(parseIanTex(tex), tex).toBeNull();
  });
});


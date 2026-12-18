import { describe, expect, it } from 'vitest';
import { parseIanTex } from '../../quiz/ian';
import { actuarialLayouts, keyboardLayouts } from './keyboardLayouts';

describe('math keyboard layouts', () => {
  it('opens on a tab of math templates, then the v4.9.22 tabs', () => {
    expect(keyboardLayouts.slice(1)).toEqual(['numeric', 'symbols', 'alphabetic', 'greek']);
  });

  it('has a fraction key drawn as a fraction, and rows that fit a 320 px screen', () => {
    const rows = (keyboardLayouts[0] as { rows: unknown[][] }).rows;
    const keys = rows.flat() as Array<{ latex?: string }>;
    expect(keys.some((key) => key.latex === '\\frac{#@}{#?}')).toBe(true);
    for (const row of rows) expect(row.length).toBeLessThanOrEqual(8);
  });
});

// Gate A4 (ADR-0041): what the actuarial keys insert is what the answer reader accepts.
const keys = (layout: (typeof actuarialLayouts)[number]) =>
  layout.rows.flat().flatMap((key) => (typeof key === 'object' && 'latex' in key ? [key as { latex: string; tooltip?: string; label?: string }] : []));

describe('the actuarial keyboard tabs', () => {
  it('are an Actuarial tab and a Status tab, in that order', () => {
    expect(actuarialLayouts.map((layout) => layout.tooltip)).toEqual(['Actuarial notation', 'Roof and precedence']);
  });

  it('give every key that is not a plain letter a tooltip or a label, so it can be told apart', () => {
    for (const key of actuarialLayouts.flatMap(keys)) {
      if (/^[A-Za-z]_\{#\?\}$|^\\ell_\{#\?\}$|^[a-z]$|^[:]$|^\(12\)$/.test(key.latex)) continue;
      expect(key.tooltip ?? key.label, key.latex).toBeTruthy();
    }
  });

  it('keep every row to 8 keys, so it fits a 320 px screen', () => {
    for (const layout of actuarialLayouts) for (const row of layout.rows) expect(row.length).toBeLessThanOrEqual(8);
  });

  it('put the roof and the precedence marks on the Status tab', () => {
    const latex = keys(actuarialLayouts[1]).map((key) => key.latex);
    expect(latex).toEqual(expect.arrayContaining(['\\overgroup{#@}', '\\overline{#@}', '\\overset{1}{#@}', '\\overset{2}{#@}', '\\underset{1}{#@}', '\\underset{2}{#@}', '\\overset{#?}{#@}', '\\underset{#?}{#@}']));
  });

  it('insert TeX that reads as a symbol once its blanks are filled, wherever they are used', () => {
    const fill = (latex: string) => latex.replaceAll('#?', 'x').replaceAll('#@', 'A');
    for (const key of actuarialLayouts[1].rows.flat().flatMap((one) => (typeof one === 'object' && 'latex' in one ? [(one as { latex: string }).latex] : []))) {
      if (!/[\\]/.test(key)) continue;
      expect(parseIanTex(`A_{${fill(key)}}`), key).not.toBeNull();
    }
    for (const key of keys(actuarialLayouts[0]).map((one) => one.latex)) {
      if (/^[A-Za-z]_|^\\ell_/.test(key)) expect(parseIanTex(fill(key)), key).not.toBeNull();
      if (/^\\(ddot|bar|tilde|mathring)/.test(key)) expect(parseIanTex(`${fill(key)}_{x}`), key).not.toBeNull();
    }
  });

  // MathLive names a keycap from its tooltip, then its label, then its TeX (getKeycapAriaLabel). A screen reader
  // must not be read `A_{#?}` or `\\overgroup{#@}`.
  it('name every key in words a screen reader can say, not in TeX', () => {
    for (const key of actuarialLayouts.flatMap(keys)) {
      const name = (key.tooltip ?? key.label ?? key.latex).trim();
      expect(name, key.latex).not.toMatch(/[\\#{}_^]/);
      expect(name.length, key.latex).toBeGreaterThan(0);
    }
  });
});

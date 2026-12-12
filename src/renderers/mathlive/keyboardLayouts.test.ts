import { describe, expect, it } from 'vitest';
import { keyboardLayouts } from './keyboardLayouts';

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

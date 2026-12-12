import { describe, expect, it } from 'vitest';
import { focusScrollers } from './scrollFocus';

function sized(element: Element, scrollWidth: number, clientWidth: number) {
  Object.defineProperty(element, 'scrollWidth', { configurable: true, value: scrollWidth });
  Object.defineProperty(element, 'clientWidth', { configurable: true, value: clientWidth });
}

describe('focusScrollers (WCAG 2.1.1: a scrolling region is reachable by keyboard)', () => {
  it('adds a tab stop only while a region overflows', () => {
    const root = document.createElement('div');
    root.innerHTML = '<div class="katex-display"></div><div class="table-scroll"></div><pre></pre>';
    const [math, table, code] = root.children;
    sized(math, 500, 300);
    sized(table, 300, 300);
    sized(code, 301, 300);

    focusScrollers(root);
    expect(math).toHaveAttribute('tabindex', '0');
    expect(table).not.toHaveAttribute('tabindex');
    expect(code).toHaveAttribute('tabindex', '0');

    sized(math, 300, 300);
    focusScrollers(root);
    expect(math).not.toHaveAttribute('tabindex');
  });
});

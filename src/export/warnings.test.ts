import { describe, expect, it } from 'vitest';
import type { Lesson } from '../lessons/types';
import { deckWarnings, studentWarnings } from './warnings';

const lesson = (...contents: string[]): Lesson =>
  ({ title: 'L', sections: contents.map((content, i) => ({ id: `s${i}`, label: `§${i + 1}`, content })), quiz: [] }) as unknown as Lesson;

describe('export diagnostics (v4.9.22)', () => {
  it('says nothing about a short lesson', () => {
    expect(studentWarnings(lesson('<p>short</p>'))).toEqual([]);
    expect(deckWarnings(lesson('<p>short</p>'))).toEqual([]);
  });

  it('warns a student export about empty, long and heavy sections', () => {
    const warnings = studentWarnings(lesson('', `<p>${'word '.repeat(800)}</p>`, `<table>${'<tr><td>1</td></tr>'.repeat(40)}</table>`, '<svg></svg>'.repeat(0) + '<div class="svg-wrap"></div>'.repeat(4)));
    expect(warnings.join('\n')).toMatch(/§1: section content is empty[\s\S]*§2: long section[\s\S]*§3: table is large[\s\S]*§4: many visual/);
  });

  it('warns a slide export about long sections, big tables and many equations', () => {
    const warnings = deckWarnings(lesson(`<p>${'word '.repeat(500)}</p>`, `<table>${'<tr><td>1</td></tr>'.repeat(20)}</table>`, `<p>${'\\(x\\) '.repeat(9)}</p>`)).join('\n');
    expect(warnings).toContain('§1: add explicit <!-- slide --> breaks');
    expect(warnings).toContain('§2 planned slide 1 has a large table');
    expect(warnings).toContain('§3 planned slide 1 contains many equations');
  });
});

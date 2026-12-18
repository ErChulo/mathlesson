import { describe, expect, it } from 'vitest';
import legacy from '../../tools/parity/fixtures/legacy-inserts.json';
import { snippets } from './snippets';

// What each Insert button of v4.9.22 wrote into the section, read from the old app itself
// (tools/parity/fixtures/legacy-inserts.json). The new buttons write the same text.
const written = legacy as Record<string, { v: string }>;
const idOf: Record<string, string> = { manim: 'video' };

// Differences on purpose, each with its reason.
const onPurpose: Record<string, string> = {
  // The old text lost its backslashes to template escapes (a tab and a form feed in the formula). The new text is real LaTeX.
  'grid-3': 'formula',
  // Board code is read, not run (ADR-0031), so the new app offers ready-made boards instead of one code board.
  jsxgraph: 'boards',
  // These open a form first; their text comes from the form (see the forms test).
  'explore-2d': 'form',
  'explore-3d': 'form',
  exercise: 'form',
};

describe('Insert buttons write what v4.9.22 wrote', () => {
  for (const [id, { v }] of Object.entries(written)) {
    if (onPurpose[id]) continue;
    it(id, () => {
      const mine = snippets.find((snippet) => snippet.id === (idOf[id] ?? id));
      expect(mine, `no snippet for ${id}`).toBeDefined();
      expect(mine!.html).toBe(v);
    });
  }

  it('grid-3 differs only in its formula', () => {
    const mine = snippets.find((snippet) => snippet.id === 'grid-3')!.html;
    const old = written['grid-3'].v;
    const strip = (html: string) => html.replace(/<div class="math-display">[\s\S]*?<\/div>/, '').replace(/\s+/g, ' ');
    expect(strip(mine)).toBe(strip(old));
  });
});

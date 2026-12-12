import { describe, expect, it } from 'vitest';
import { parseBlocks } from './blocks';
import { LESSON_SCHEMA_VERSION, normalizeLesson } from './normalizeLesson';

const minimal = { sections: [{ content: '<p>a</p>' }], quiz: [] };

describe('parseBlocks', () => {
  it('keeps an unknown element as html-fallback with its markup intact', () => {
    const html = '<x-widget data-secret="1"><b>keep</b></x-widget>';
    expect(parseBlocks(html)).toEqual([
      { type: 'html-fallback', originalType: 'x-widget', rendererSource: html, displayHTML: html },
    ]);
  });

  it('drops no non-whitespace node: text, comments, style and script are all kept', () => {
    const blocks = parseBlocks('<style>.a{}</style>loose text<!-- note --><!-- slide --><script type="text/x">1</script>');
    expect(blocks.map((b) => b.type)).toEqual(['html-fallback', 'paragraph', 'html-fallback', 'layout-control', 'html-fallback']);
    expect(blocks.map((b) => b.displayHTML)).toEqual([
      '<style>.a{}</style>',
      'loose text',
      '<!-- note -->',
      '<!-- slide -->',
      '<script type="text/x">1</script>',
    ]);
  });

  it.each([
    ['<h2>t</h2>', 'heading'],
    ['<p>t</p>', 'paragraph'],
    ['<hr>', 'break'],
    ['<div class="math-display">x</div>', 'math'],
    ['<div class="callout def">x</div>', 'callout'],
    ['<div class="ml-grid"></div>', 'grid'],
    ['<div class="mermaid-wrap"><pre class="mermaid">flowchart LR</pre></div>', 'mermaid'],
    ['<div class="jsx-wrap"></div>', 'jsxgraph'],
    ['<div data-plot="p"></div>', 'plotly'],
    ['<div data-explore="2d"></div>', 'explore-2d'],
    ['<div data-explore="3d"></div>', 'explore-3d'],
    ['<table></table>', 'table'],
    ['<div class="stat-block"></div>', 'stat-block'],
    ['<svg></svg>', 'svg'],
    ['<div class="manim-slot"></div>', 'manim'],
    ['<div class="exercise-widget"></div>', 'exercise'],
  ])('classifies %s as %s', (html, type) => {
    expect(parseBlocks(html)[0].type).toBe(type);
  });

  it('extracts the canonical Mermaid and JSXGraph source', () => {
    expect(parseBlocks('<div class="mermaid-wrap"><pre class="mermaid">A --&gt; B</pre></div>')[0].rendererSource).toBe('A --> B');
    expect(parseBlocks('<div class="jsx-wrap"><script type="text/jsxgraph">board()</script></div>')[0].rendererSource).toBe('board()');
  });

  it('runs no lesson script or handler while parsing', () => {
    const flag = window as unknown as { pwned?: boolean };
    parseBlocks('<script>window.pwned = true</script><img src="x" onerror="window.pwned = true">');
    expect(flag.pwned).toBeUndefined();
  });
});

describe('normalizeLesson', () => {
  it.each([null, 3, 'x', [], {}, { sections: [] }, { quiz: [] }, { sections: ['<p>'], quiz: [] }, { sections: [], quiz: [null] }])(
    'rejects malformed input %j',
    (input) => {
      expect(() => normalizeLesson(input)).toThrow('Invalid lesson JSON');
    },
  );

  it('applies the legacy defaults and accepts a { lesson } wrapper', () => {
    const { lesson } = normalizeLesson({ lesson: minimal });
    expect(lesson.title).toBe('Imported Lesson');
    expect(lesson.schemaVersion).toBe(LESSON_SCHEMA_VERSION);
    expect(lesson.audio).toEqual({ src: '', label: 'Narration' });
    expect(lesson.sections[0]).toEqual({ id: 'imported_s0', label: '§1', content: '<p>a</p>' });
  });

  it('round-trips unknown properties and unknown blocks through JSON unchanged', () => {
    const input = {
      title: 'T',
      extra: { keep: true },
      sections: [{ id: 's', label: 'S', content: '<x-new>q</x-new>', authorNote: 'n' }],
      quiz: [{ type: 'ranking', stem: 'order', items: [3, 1] }],
    };
    const { lesson } = normalizeLesson(input);
    const again = normalizeLesson(JSON.parse(JSON.stringify(lesson))).lesson;
    expect(again).toEqual(lesson);
    expect(again).toMatchObject(input);
  });

  it('does not share objects with its input', () => {
    const input = { sections: [], quiz: [{ type: 'mc', options: ['a'] }] };
    const { lesson } = normalizeLesson(input);
    (lesson.quiz[0].options as string[]).push('b');
    expect(input.quiz[0].options).toEqual(['a']);
  });

  it('resolves a contentId against known templates and keeps an unresolved one', () => {
    const { lesson, diagnostics } = normalizeLesson(
      { sections: [{ id: 'a', contentId: 'known' }, { id: 'b', contentId: 'gone' }], quiz: [] },
      { known: '<p>from template</p>' },
    );
    expect(lesson.sections[0]).toMatchObject({ content: '<p>from template</p>' });
    expect(lesson.sections[0]).not.toHaveProperty('contentId');
    expect(lesson.sections[1]).toMatchObject({ contentId: 'gone', content: '' });
    expect(diagnostics.join()).toContain('gone');
  });

  it('gives duplicate section ids distinct values, because section memory is keyed by id', () => {
    const { lesson, diagnostics } = normalizeLesson({ sections: [{ id: 'a' }, { id: 'a' }, { id: 'a-2' }], quiz: [] });
    expect(new Set(lesson.sections.map((s) => s.id)).size).toBe(3);
    expect(diagnostics.join()).toContain('a');
  });

  it('keeps an unrecognized schema version and reports it', () => {
    const { lesson, diagnostics } = normalizeLesson({ ...minimal, schemaVersion: 'mathlesson.lesson.v9' });
    expect(lesson.schemaVersion).toBe('mathlesson.lesson.v9');
    expect(diagnostics.join()).toContain('mathlesson.lesson.v9');
  });
});

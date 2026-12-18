import { describe, expect, it } from 'vitest';
import { builtinLessons } from '../../lessons/builtin';
import { prepareSection, type Slot } from './prepareSection';

const prepare = (content: string, lessonKey = 'demo') => prepareSection(content, lessonKey);
const kinds = (slots: Slot[]) => slots.map((slot) => slot.kind);

describe('an exercise in actuarial notation (A3)', () => {
  it('keeps data-notation, so the answer is graded as a symbol', () => {
    const { slots } = prepareSection(
      '<div class="exercise-widget" data-type="math" data-notation="ian" data-answer="&lt;act-px x=&quot;x&quot; t=&quot;5&quot;&gt;&lt;/act-px&gt;"><div class="exercise-prompt">Write it</div></div>',
      '',
    );
    expect(slots).toEqual([{ kind: 'exercise', exercise: { type: 'math', notation: 'ian', answer: '<act-px x="x" t="5"></act-px>' } }]);
  });
});

describe('prepareSection', () => {
  it('puts a slot where each Mermaid source, built-in plot and built-in table goes', () => {
    const { fragment, slots } = prepare(
      '<div class="mermaid-wrap"><div class="mermaid-label">L</div><pre class="mermaid">flowchart LR\n A--&gt;B</pre></div><div data-plot="demo-chart"></div><div id="demo-table-wrap"></div>',
    );

    expect(kinds(slots)).toEqual(['mermaid', 'figure', 'figure']);
    expect(slots[0]).toMatchObject({ source: 'flowchart LR\n A-->B' });
    expect(slots.slice(1)).toEqual([
      { kind: 'figure', figure: 'plots', name: 'demo-chart' },
      { kind: 'figure', figure: 'tables', name: 'demo-table-wrap' },
    ]);
    expect(fragment.querySelectorAll('[data-ml-slot]')).toHaveLength(3);
    expect(fragment.querySelector('.mermaid-label')?.textContent).toBe('L');
  });

  it('names what is not supported yet', () => {
    const { fragment, slots } = prepare(
      '<div class="explore-widget" data-explore="9d" data-title="Sine"></div><div class="jsx-wrap" data-title="Circle"></div><div data-plot="unknown-plot"></div>',
    );

    // In page order.
    const inPage = [...fragment.querySelectorAll('[data-ml-slot]')].map((host) => slots[Number(host.getAttribute('data-ml-slot'))]);
    expect(inPage.map((slot) => (slot.kind === 'unsupported' ? slot.label : ''))).toEqual([
      'Interactive exploration: Sine',
      'Geometry board: Circle',
      'Chart',
    ]);
  });

  it('turns an exercise into a slot with its answer data, keeping the prompt', () => {
    const { fragment, slots } = prepare(
      '<div class="exercise-widget" data-answer="x" data-alt-answers="y" data-hint="h"><div class="exercise-prompt">Compute</div><math-field></math-field><button>Check</button></div>',
    );

    expect(slots).toEqual([{ kind: 'exercise', exercise: { type: 'math', answer: 'x', altAnswers: 'y', hint: 'h' } }]);
    expect(fragment.querySelector('.exercise-prompt')?.textContent).toBe('Compute');
    expect(fragment.querySelector('button, math-field')).toBeNull();
  });

  // v4.9.22 put a section in the page with innerHTML: what the author wrote is what is shown.
  it('keeps lesson HTML as written: styles, ids, handlers and controls', () => {
    const { fragment } = prepare(
      '<style>.mine{color:red}</style><div id="mine" name="n" style="position:absolute;top:0" tabindex="0" onclick="this.textContent=1">x</div>' +
        '<form><input type="range"><button type="button">Go</button><select><option>a</option></select><textarea></textarea></form>' +
        '<canvas id="own"></canvas><iframe src="https://example.org/"></iframe><a href="https://example.org/">l</a>',
    );

    expect(fragment.querySelector('style')?.textContent).toBe('.mine{color:red}');
    const mine = fragment.querySelector('#mine')!;
    expect(mine.getAttribute('onclick')).toBe('this.textContent=1');
    expect(mine.getAttribute('style')).toBe('position:absolute;top:0');
    expect(mine.getAttribute('name')).toBe('n');
    expect(fragment.querySelector('form input, form button, select, textarea')).not.toBeNull();
    expect(fragment.querySelector('canvas#own, iframe')).not.toBeNull();
    expect(fragment.querySelectorAll('[data-ml-slot]')).toHaveLength(0);
    expect(fragment.querySelector('a')?.hasAttribute('target')).toBe(false);
  });

  it('parses without running anything: no handler or script fires before the section is shown', () => {
    const { fragment } = prepare('<img src="x" onerror="window.fired=1"><script>window.fired=2</script>');

    expect(fragment.querySelector('img')?.ownerDocument.defaultView).toBeNull();
  });

  it('ignores slot markers written by the lesson', () => {
    const { fragment, slots } = prepare('<div data-ml-slot="0">x</div>');

    expect(slots).toEqual([]);
    expect(fragment.querySelector('[data-ml-slot]')).toBeNull();
  });

  it('every built-in data-plot and table id has a figure', () => {
    for (const [key, lesson] of Object.entries(builtinLessons)) {
      for (const section of lesson.sections) {
        const labels = prepare(section.content, key).slots.flatMap((slot) => (slot.kind === 'unsupported' ? [slot.label] : []));
        expect(labels, `${key}/${section.id}`).not.toContain('Chart');
        const tables = section.content.match(/id="[a-z-]+-table-wrap"/g) ?? [];
        expect(prepare(section.content, key).slots.filter((s) => s.kind === 'figure' && s.figure === 'tables')).toHaveLength(
          tables.filter((id) => !id.includes('my-table')).length,
        );
      }
    }
  });
});

describe('geometry boards', () => {
  const slotsOf = (html: string) => prepareSection(html, '').slots;

  it('draws a named app board', () => {
    expect(slotsOf('<div class="jsx-wrap" data-init="derivativeBoard" data-title="Tangent" style="height:340px;"></div>')).toEqual([
      { kind: 'board', board: 'derivativeBoard', title: 'Tangent', height: 340 },
    ]);
  });

  it.each([
    ['an unknown initializer', '<div class="jsx-wrap" data-init="mine" data-title="T"></div>'],
    ['an inherited name', '<div class="jsx-wrap" data-init="constructor" data-title="T"></div>'],
  ])('does not draw %s', (_, html) => {
    expect(slotsOf(html)).toEqual([{ kind: 'unsupported', label: 'Geometry board: T' }]);
  });

  it('keeps inline board code to be read, ahead of a named board, as v4.9.22 ordered them', () => {
    const html = '<div class="jsx-wrap" data-jsx="mine" data-init="derivativeBoard" style="height:300px;"><script type="text/jsxgraph">board.create("point", [1, 1]);</script></div>';
    expect(slotsOf(html)).toEqual([{ kind: 'board', code: 'board.create("point", [1, 1]);', title: 'mine', height: 300 }]);
  });

  it('keeps a chart the lesson has a function for, and names one it has not', () => {
    const slots = prepareSection('<div class="plot" data-plot="c"></div><div data-plot="constructor" data-title="T"></div>', '', undefined, { c: '(L, el) => 1' }).slots;
    expect(slots).toEqual([
      { kind: 'script-plot', code: '(L, el) => 1', title: '', height: 360 },
      { kind: 'unsupported', label: 'Chart: T' },
    ]);
  });
});

describe('demo audio', () => {
  it('replaces the whole player of the demo lesson, not only its Play button', () => {
    const { fragment, slots } = prepareSection(
      '<div class="callout"><div class="player"><button id="demo-audio-play">Play</button><div id="demo-audio-bar"></div><button id="demo-audio-stop">Stop</button></div></div>',
      'demo',
    );

    expect(slots).toEqual([{ kind: 'demo-audio' }]);
    expect(fragment.querySelector('.player')).toBeNull();
    expect(fragment.querySelector('.callout [data-ml-slot]')).not.toBeNull();
  });
});

describe('demo canvas', () => {
  it('draws the demo lesson canvas, and no other canvas', () => {
    expect(prepareSection('<canvas id="demo-canvas"></canvas>', 'demo').slots).toEqual([{ kind: 'demo-canvas' }]);
    expect(prepareSection('<canvas id="mine"></canvas>', '').slots).toEqual([]);
  });
});

describe('explorations', () => {
  it('hands a 2D or 3D widget to the app with its data attributes', () => {
    const { slots } = prepareSection('<div class="explore-widget" data-explore="3d" data-fn="(x,y,p) => x" style="height:320px"></div>', '');

    // The height written in the style (v4.9.22) comes along as data-height; the style itself stays out.
    expect(slots).toEqual([{ kind: 'explore', attributes: { 'data-explore': '3d', 'data-fn': '(x,y,p) => x', 'data-height': '320' } }]);
  });

  it('passes no height when the style has none', () => {
    const { slots } = prepareSection('<div class="explore-widget" data-explore="2d" style="color:red"></div>', '');

    expect(slots).toEqual([{ kind: 'explore', attributes: { 'data-explore': '2d' } }]);
  });
});

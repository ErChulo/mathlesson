import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryStorage } from '../test/storage';
import { App } from './App';
import { storageKeys } from './storageKeys';

let storage: Storage;
beforeAll(async () => {
  await Promise.all([
    import('../components/lesson/AdvancedPanelCard'),
    import('../components/editor/LessonEditor'),
    import('../components/panels/CalculatorPanel'),
    import('../components/panels/StatisticsPanel'),
    import('nerdamer'),
  ]);
}, 60_000);
beforeEach(() => {
  storage = createMemoryStorage();
  vi.stubGlobal('localStorage', storage);
});
afterEach(() => vi.unstubAllGlobals());

const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const content = () => screen.getByLabelText<HTMLTextAreaElement>('Content (HTML and LaTeX)');

async function openPanel(name: string, heading = name) {
  const toggle = screen.getByRole('button', { name: 'Advanced panels' });
  if (toggle.getAttribute('aria-expanded') !== 'true') fireEvent.click(toggle);
  click(name);
  await screen.findByRole('heading', { level: 1, name: heading });
}

async function newLesson(html: string) {
  render(<App />);
  await openPanel('Lesson editor');
  click('New lesson');
  type('Content (HTML and LaTeX)', html);
}

describe('block editing (AUTH-007)', () => {
  it('edits, moves, copies and deletes one block, leaving the others as written', async () => {
    await newLesson('<h2>Top</h2>\n<div   data-odd = "kept">Middle</div>\n<p>End</p>');
    click('Edit by block');
    const blocks = screen.getByRole('list', { name: 'Blocks' });
    expect(within(blocks).getAllByRole('button')).toHaveLength(3);

    fireEvent.click(within(blocks).getByRole('button', { name: /End/ }));
    type('Block source', '<p>Finish</p>');
    click('Move block up');
    click('Duplicate block');
    click('Edit whole section');
    expect(content().value).toBe('<h2>Top</h2>\n<p>Finish</p>\n<p>Finish</p>\n<div   data-odd = "kept">Middle</div>\n');

    click('Edit by block');
    fireEvent.click(within(screen.getByRole('list', { name: 'Blocks' })).getAllByRole('button', { name: /Finish/ })[0]);
    click('Delete block');
    click('Edit whole section');
    expect(content().value).toBe('<h2>Top</h2>\n<p>Finish</p>\n<div   data-odd = "kept">Middle</div>\n');
  });

  it('inserts a snippet at the cursor', async () => {
    await newLesson('<p>a</p><p>b</p>');
    content().setSelectionRange(8, 8);
    type('Insert', 'callout-thm');
    click('Insert block');

    expect(content().value).toMatch(/^<p>a<\/p>\n?<div class="callout thm">[\s\S]*<\/div>\n<p>b<\/p>$/);
  });

  it('builds an exercise from a form, and refuses a function it cannot draw', async () => {
    await newLesson('');
    type('Insert', 'exercise');
    type('Prompt', 'What is 1+1?');
    type('Answer', '2');
    click('Insert block');
    expect(content().value).toContain('data-answer="2"');

    type('Insert', 'explore-2d');
    type('Function', '(x,p) => fetch(');
    click('Insert block');
    expect(screen.getByRole('alert')).toHaveTextContent(/function/);
    expect(content().value).not.toContain('fetch');
  });
});

describe('an exercise answered in actuarial notation (A3, ADR-0040)', () => {
  it('swaps the answer text for the symbol fields, and writes the symbol as the answer', async () => {
    await newLesson('<p>x</p>');
    type('Insert', 'exercise');
    type('Prompt', 'Write the 5-year survival probability');
    expect(screen.queryByLabelText('Symbol')).not.toBeInTheDocument();
    fireEvent.click(screen.getByLabelText('Answer is actuarial notation'));
    expect(screen.queryByLabelText('Answer')).not.toBeInTheDocument();
    type('Symbol', 'act-px');
    type('Duration (lower left)', '5');
    click('Insert block');

    const html = content().value;
    expect(html).toContain('data-notation="ian"');
    expect(html).toContain('data-answer="&lt;act-px x=&quot;x&quot; t=&quot;5&quot;');
  });
});

describe('actuarial notation in the Insert bar (A2, ADR-0039)', () => {
  it('picks a symbol, fills its fields and puts it inside the sentence at the cursor', async () => {
    await newLesson('<p>The  is paid</p>');
    content().setSelectionRange(7, 7);
    type('Insert', 'ian-symbol');
    type('Symbol', 'act-px');
    type('Duration (lower left)', '5');
    // What it will look like, drawn by the library itself.
    expect(await screen.findByRole('img', { name: 'Survival probability, status x, duration 5' })).toBeInTheDocument();
    click('Insert symbol');

    expect(content().value).toBe('<p>The <act-px x="x" t="5" role="img" aria-label="Survival probability, status x, duration 5"></act-px> is paid</p>');
  });

  it('offers a flag as a checkbox and a corner as a text field, for any symbol', async () => {
    await newLesson('');
    type('Insert', 'ian-symbol');
    type('Symbol', 'act-symb');
    type('Central symbol, such as A, a or V', 'P');
    fireEvent.change(screen.getByLabelText('Accent'), { target: { value: 'bar' } });
    click('Insert symbol');
    expect(content().value).toContain('<act-symb principal="P"');
    expect(content().value).toContain('accent="bar"');

    type('Symbol', 'act-ax');
    fireEvent.click(screen.getByLabelText('Continuous payment (bar)'));
    click('Insert symbol');
    expect(content().value).toMatch(/<act-ax x="x" n="n" continuous role="img"/);
  });

  it('finds a macro in the list, and inserts it as act-math with a spoken description', async () => {
    await newLesson('');
    type('Insert', 'ian-macro');
    type('Find a macro', 'angl');
    fireEvent.click(screen.getByRole('button', { name: '\\anglr' }));
    expect(screen.getByLabelText<HTMLInputElement>('Macro').value).toBe('\\anglr');
    type('Macro', '\\Ax{\\termxn}');
    type('Spoken description (optional)', 'Term insurance');
    click('Insert symbol');
    expect(content().value).toBe('<act-math role="img" aria-label="Term insurance">\\Ax{\\termxn}</act-math>');
  });

  it('says so when the macro is empty', async () => {
    await newLesson('');
    type('Insert', 'ian-macro');
    click('Insert symbol');
    expect(screen.getByRole('alert')).toHaveTextContent(/macro/i);
  });

  it('in block mode, puts the symbol in a paragraph of its own', async () => {
    await newLesson('<h2>Top</h2>');
    click('Edit by block');
    type('Insert', 'ian-symbol');
    type('Symbol', 'act-lx');
    click('Insert symbol');
    click('Edit whole section');
    expect(content().value).toMatch(/^<h2>Top<\/h2>\n?<p><act-lx x="x"[^>]*><\/act-lx><\/p>/);
  });
});

describe('"Rebuild section HTML" (v4.9.22)', () => {
  it('writes the section again from its blocks, one blank line apart', async () => {
    await newLesson('  <h2>Top</h2>\n\n\n\n<p>Middle  kept</p>   <p>End</p>\n\n');
    click('Edit by block');
    click('Rebuild section HTML');
    click('Edit whole section');
    expect(content().value).toBe('<h2>Top</h2>\n\n<p>Middle  kept</p>\n\n<p>End</p>');
  });
});

describe('calculator and statistics inserts (AUTH-008)', () => {
  const draftContent = () => (JSON.parse(storage.getItem(storageKeys.draft)!) as { lesson: { sections: Array<{ content: string }> } }).lesson.sections;

  it('adds a result to the section selected in the editor', async () => {
    await newLesson('<p>first</p>');
    click('Add section');
    type('Content (HTML and LaTeX)', '<p>second</p>');

    await openPanel('Calculator');
    type('Expression or equation', 'x^3');
    type('Operation', 'differentiate');
    click('Run');
    fireEvent.click(await screen.findByRole('button', { name: 'Insert as display math' }));

    expect(screen.getByRole('status', { name: 'Insertion' })).toHaveTextContent('Added to');
    expect(draftContent()[1].content).toMatch(/^<p>second<\/p>\n<div class="math-display">[\s\S]*x\^/);
    expect(draftContent()[0].content).toBe('<p>first</p>');

    await openPanel('Statistics');
    click('Run');
    click('Insert statistics block');
    expect(draftContent()[1].content).toContain('data-stat-type="summary"');

    await openPanel('Lesson editor');
    expect(content().value).toContain('data-stat-type="summary"');
  }, 60_000);

  it('says where to go when nothing is open in the editor', async () => {
    render(<App />);
    await openPanel('Statistics');
    click('Run');
    click('Insert result as a callout');

    expect(screen.getByRole('status', { name: 'Insertion' })).toHaveTextContent('Lesson editor');
  });
});

describe('code blocks tools (v4.9.22)', () => {
  it('filters by type, validates, inserts an example, copies and saves', async () => {
    const writeText = vi.fn(() => Promise.resolve());
    vi.stubGlobal('navigator', { ...window.navigator, clipboard: { writeText } });
    await newLesson('<pre class="mermaid">flowchart TD\n A-->B</pre>\n<svg viewBox="0 0 1 1"></svg>');
    const list = () => screen.getByRole('list', { name: 'Code blocks' });
    expect(within(list()).getAllByRole('button')).toHaveLength(2);
    type('Block type', 'mermaid');
    expect(within(list()).getAllByRole('button')).toHaveLength(1);

    fireEvent.click(within(list()).getByRole('button'));
    type('Mermaid source', 'nonsense');
    click('Validate');
    expect(screen.getByRole('status', { name: 'Code block' })).toHaveTextContent('start with a valid diagram keyword');
    click('Insert example');
    expect(screen.getByLabelText<HTMLTextAreaElement>('Mermaid source').value).toContain('A[Start]');
    click('Copy');
    expect(writeText).toHaveBeenCalledWith(expect.stringContaining('A[Start]'));
    click('Save code');
    expect(content().value).toContain('A[Start]');
  });
});

describe('structured blocks and draft export (v4.9.22)', () => {
  it('edits a block as a record and adds a paragraph and math', async () => {
    await newLesson('<p>first</p>\n');
    click('Edit by block');
    click('Add paragraph');
    click('Add math');
    fireEvent.click(within(screen.getByRole('list', { name: 'Blocks' })).getByRole('button', { name: /first/ }));
    type('Record type', 'heading');
    type('Title / label', 'h3');
    click('Apply block record');
    click('Edit whole section');
    expect(content().value).toContain('<h3>first</h3>');
    expect(content().value).toContain('New paragraph block.');
    expect(content().value).toContain('x^2+y^2=1');
  });

  it('exports the draft without saving it first', async () => {
    await newLesson('<p>unsaved words</p>');
    click('Export student copy or slides');
    expect(await screen.findByRole('button', { name: 'Download student copy' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Download slide deck' })).toBeInTheDocument();
  });
});

describe('Arquero in the editor (v4.9.22)', () => {
  it('inserts an Arquero block and shows its table in the preview', async () => {
    await newLesson('<p>data</p>\n');
    type('Insert', 'arquero');
    click('Insert block');
    expect(content().value).toContain('<script type="text/arquero">');
    expect(await within(screen.getByRole('region', { name: 'Section preview' })).findByRole('table', {}, { timeout: 30_000 })).toHaveTextContent('21.00');
  }, 60_000);
});

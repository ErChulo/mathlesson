import { describe, expect, it } from 'vitest';
import { codeExample, duplicateBlock, findCodeBlocks, removeBlock, replaceBlock, validateCode, type CodeType } from './codeBlocks';

const section = (content: string, label = '§1') => ({ id: label, label, content });
const MIXED = [
  '<h2>Top</h2>',
  '<div class="mermaid-wrap"><div class="mermaid-label">Loop</div><pre class="mermaid">flowchart TD\n  A-->B</pre></div>',
  '<div class="ml-grid"><div class="explore-widget" data-explore="2d" data-title="Wave" data-fn="(x,p) => x"></div></div>',
  '<div class="jxgbox" data-init="circleTheorem"></div>',
  '<div class="svg-wrap" data-title="Square"><svg viewBox="0 0 1 1"></svg></div>',
  '<div class="manim-slot"><div class="manim-header">scene.mp4</div></div>',
  '<div class="aq-wrap" data-aq-title="Means"></div>',
].join('\n');

describe('code blocks (v4.9.22 Code Blocks tab)', () => {
  it('finds every block that has source, nested ones too, with its type and name', () => {
    const found = findCodeBlocks([section(MIXED)]);
    expect(found.map((block) => [block.type, block.name])).toEqual([
      ['mermaid', 'Loop'],
      ['plotly', 'Wave'],
      ['jsxgraph', 'circleTheorem'],
      ['arquero', 'Means'],
      ['manim', 'scene.mp4'],
      ['svg', 'Square'],
    ]);
    expect(found[0].code).toBe('flowchart TD\n  A-->B');
    expect(found[1].code).toContain('data-explore="2d"');
  });

  it('replaces, duplicates and removes one block', () => {
    const [mermaid, plot] = findCodeBlocks([section(MIXED)]);
    expect(replaceBlock(MIXED, mermaid, 'graph LR\n  C-->D')).toContain('graph LR');
    const twice = duplicateBlock(MIXED, mermaid);
    expect(findCodeBlocks([section(twice)]).filter((block) => block.type === 'mermaid')).toHaveLength(2);
    expect(findCodeBlocks([section(removeBlock(MIXED, plot))]).some((block) => block.type === 'plotly')).toBe(false);
    expect(() => replaceBlock(MIXED, plot, 'just words')).toThrow('one valid HTML element');
  });

  it.each<[CodeType, string, boolean]>([
    ['mermaid', 'flowchart TD\n A-->B', true],
    ['mermaid', 'picture of a cat', false],
    ['plotly', '<div data-explore="2d" data-fn="(x,p) => x" data-params="[]"></div>', true],
    ['plotly', '<div data-explore="2d" data-fn="(x,p) => fetch(x)" data-params="[]"></div>', true],
    ['plotly', '<div data-explore="2d" data-fn="(x,p) => (" data-params="[]"></div>', true], // v4.9.22 looks only for the two attributes
    ['jsxgraph', '<div class="jxgbox" data-init="circleTheoremBoard"></div>', true],
    ['jsxgraph', '<div class="jxgbox" data-init="mine"></div>', false],
    ['arquero', 'return renderAqTable(aq.table({x:[1]}))', true],
    ['arquero', 'const x = 1;', false],
    ['arquero', 'return (', true], // v4.9.22 looks only for a return
    ['manim', '<div class="manim-slot"></div>', true],
    ['manim', '<p>none</p>', false],
    ['manim', '<div class="manim-slot"><video src="a.mp4"></video></div>', true],
    ['svg', '<svg viewBox="0 0 1 1"></svg>', true],
    ['svg', '', false],
  ])('validates %s %j as %s', (type, code, ok) => expect(validateCode(type, code).ok).toBe(ok));

  it.each<CodeType>(['mermaid', 'plotly', 'jsxgraph', 'arquero', 'manim', 'svg'])('offers an example of %s that validates', (type) => {
    expect(validateCode(type, codeExample(type))).toMatchObject({ ok: true });
  });

  it('edits only the script of an Arquero block', () => {
    const content = '<div class="aq-wrap" data-aq-title="T"><script type="text/arquero">return 1;</script></div>';
    const [block] = findCodeBlocks([section(content)]);
    expect(block.code).toBe('return 1;');
    const next = replaceBlock(content, block, 'return "<p>a</p>";');
    expect(findCodeBlocks([section(next)])[0].code).toBe('return "<p>a</p>";');
    expect(next).toContain('data-aq-title="T"');
    expect(() => replaceBlock(content, block, 'return "</script><p>out</p>";')).toThrow('</script');
  });
});

describe('actuarial notation blocks (A2)', () => {
  const IAN = '<p>The <act-annuity x="x" n="n" due></act-annuity> and <act-math>\\Ax{\\termxn}</act-math> and <act-angl>n</act-angl>.</p>';

  it('finds each component, in order, with a name and its own markup', () => {
    const found = findCodeBlocks([section(IAN)]).filter((block) => block.type === 'actuarial');
    expect(found.map((block) => block.name)).toEqual(['Life annuity present value, status x, term n, due', '\\Ax{\\termxn}', 'Actuarial angle n']);
    expect(found[0].code).toBe('<act-annuity x="x" n="n" due=""></act-annuity>');
  });

  it('replaces, duplicates and removes one component, leaving the sentence', () => {
    const [annuity, macro] = findCodeBlocks([section(IAN)]).filter((block) => block.type === 'actuarial');
    expect(replaceBlock(IAN, annuity, '<act-ax x="y"></act-ax>')).toContain('<act-ax x="y"></act-ax> and');
    expect(findCodeBlocks([section(duplicateBlock(IAN, macro))]).filter((block) => block.type === 'actuarial')).toHaveLength(4);
    expect(removeBlock(IAN, macro)).toBe('<p>The <act-annuity x="x" n="n" due=""></act-annuity> and  and <act-angl>n</act-angl>.</p>');
  });

  it('checks that the block is an IAN component', () => {
    expect(validateCode('actuarial', '<act-px x="x" t="t"></act-px>').ok).toBe(true);
    expect(validateCode('actuarial', '<div>x</div>').ok).toBe(false);
    expect(validateCode('actuarial', codeExample('actuarial')).ok).toBe(true);
  });
});

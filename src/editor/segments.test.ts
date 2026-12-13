import { describe, expect, it } from 'vitest';
import { templates } from '../lessons/builtin';
import { splitBlocks } from './segments';

const trimmed = (content: string) => splitBlocks(content).map((block) => block.trim());

describe('block splitting (AUTH-007)', () => {
  it.each(Object.entries(templates))('loses nothing of built-in section %s', (_id, content) => {
    expect(splitBlocks(content).join('')).toBe(content);
  });

  it('gives the space between blocks to the block before it', () => {
    expect(splitBlocks('\n<h2>A</h2>\n\n<p>B</p>\n<!-- slide -->\n')).toEqual(['\n<h2>A</h2>\n\n', '<p>B</p>\n', '<!-- slide -->\n']);
  });

  it('keeps each top-level element, comment and text run as written', () => {
    const content = `<h2>A</h2>\n<div class="x" data-v='</div>'><div>in</div></div><!-- slide -->loose text\n<hr class="page-break"><p>B`;

    expect(splitBlocks(content).join('')).toBe(content);
    expect(trimmed(content)).toEqual(['<h2>A</h2>', `<div class="x" data-v='</div>'><div>in</div></div>`, '<!-- slide -->', 'loose text', '<hr class="page-break">', '<p>B']);
  });

  it('does not read markup inside scripts, comments or SVG as blocks', () => {
    expect(trimmed('<script>if (a < b) "</div>"</script><p>x</p>')).toHaveLength(2);
    expect(trimmed('<!-- <div> --><p>x</p>')).toHaveLength(2);
    expect(trimmed('<svg><path d="M0"/><g/></svg><p>x</p>')).toHaveLength(2);
  });

  it('closes a paragraph where HTML would', () => {
    expect(trimmed('<p>one<p>two<div>three</div>')).toEqual(['<p>one', '<p>two', '<div>three</div>']);
  });

  it('keeps unbalanced markup in one piece', () => {
    expect(trimmed('<div><p>never closed')).toEqual(['<div><p>never closed']);
    expect(splitBlocks('</div> a < b').join('')).toBe('</div> a < b');
  });

  it('has no blocks for nothing', () => {
    expect(splitBlocks('')).toEqual([]);
  });
});

// Typed or pasted HTML is often unfinished. The split runs on each change, so it must not stall.
describe('an unfinished tag with many attributes', () => {
  it.each([
    ['quoted values', `<svg ${'data-a="1" '.repeat(22)}`],
    ['spaced values', `<div ${'x = "1" '.repeat(22)}`],
    ['single quotes', `<div ${"x='1' ".repeat(22)}`],
  ])('splits at once: %s', (_name, content) => {
    const started = performance.now();
    expect(splitBlocks(content).join('')).toBe(content);
    expect(performance.now() - started).toBeLessThan(200);
  });
});

import { describe, expect, it } from 'vitest';
import { newBlock, readRecord, recordHtml } from './blockRecord';

describe('structured block records (v4.9.22)', () => {
  it.each([
    ['<h3>Title</h3>', { type: 'heading', title: 'h3', body: 'Title' }],
    ['<p>Some <b>text</b></p>', { type: 'paragraph', body: 'Some <b>text</b>' }],
    ['<div class="math-display">\\[x\\]</div>', { type: 'math', body: '\\[x\\]' }],
    ['<div class="callout def"><span class="callout-tag">Note</span> body</div>', { type: 'callout', title: 'Note' }],
    ['<div class="mermaid-wrap"><div class="mermaid-label">Loop</div><pre class="mermaid">graph LR</pre></div>', { type: 'mermaid', title: 'Loop', body: 'graph LR' }],
    ['<hr class="slide-break">', { type: 'break' }],
    ['<table><tbody><tr><td>1</td></tr></tbody></table>', { type: 'table' }],
    ['<ul><li>x</li></ul>', { type: 'html' }],
  ])('reads %s', (html, record) => expect(readRecord(`${html}\n`)).toMatchObject(record));

  it('writes a record back, with its class and title', () => {
    expect(recordHtml(readRecord('<p class="lead">a</p>'))).toBe('<p class="lead">a</p>\n');
    expect(recordHtml({ type: 'heading', title: 'h4', body: 'A < B', classes: '' })).toBe('<h4>A &lt; B</h4>\n');
    expect(recordHtml({ type: 'mermaid', title: 'Flow', body: 'graph LR\n A-->B', classes: '' })).toContain('<div class="mermaid-label">Flow</div>');
  });

  it('offers a new paragraph and new math', () => {
    expect(newBlock('paragraph')).toBe('<p>New paragraph block.</p>\n');
    expect(newBlock('math')).toContain('x^2+y^2=1');
  });
});

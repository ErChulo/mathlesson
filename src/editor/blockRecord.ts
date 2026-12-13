// The structured block record of v4.9.22: a block as a type, a title and a body.
import { escapeText } from '../quiz/questionText';

export const RECORD_TYPES = ['heading', 'paragraph', 'math', 'callout', 'mermaid', 'table', 'html', 'break'] as const;
export type RecordType = (typeof RECORD_TYPES)[number];
export type BlockRecord = { type: RecordType; title: string; body: string; classes: string };

const parse = (html: string) => new DOMParser().parseFromString(`<body>${html}`, 'text/html').body;

export function readRecord(source: string): BlockRecord {
  const body = parse(source);
  const node = body.firstElementChild;
  if (!node) return { type: 'paragraph', title: 'text', body: body.textContent?.trim() ?? '', classes: '' };
  const classes = node.getAttribute('class') ?? '';
  const tag = node.localName;
  const record = (type: RecordType, title: string, text: string): BlockRecord => ({ type, title, body: text, classes });
  if (/^h[1-6]$/.test(tag)) return record('heading', tag, node.textContent?.trim() ?? '');
  if (tag === 'p') return record('paragraph', 'paragraph', node.innerHTML);
  if (tag === 'hr') return record('break', classes || 'break', node.outerHTML);
  if (tag === 'table') return record('table', 'table', node.outerHTML);
  if (node.matches('.math-display')) return record('math', 'math display', node.innerHTML.trim());
  if (node.matches('.callout')) return record('callout', node.querySelector('.callout-tag')?.textContent?.trim() || 'callout', node.innerHTML);
  if (node.matches('.mermaid-wrap, pre.mermaid')) {
    const title = node.querySelector('.mermaid-label')?.textContent?.trim() || 'Mermaid';
    return record('mermaid', title, (node.querySelector('pre.mermaid') ?? node).textContent?.trim() ?? '');
  }
  return record('html', tag + (classes ? ` .${classes.split(/\s+/)[0]}` : ''), node.outerHTML);
}

export function recordHtml({ type, title, body, classes }: BlockRecord): string {
  const attribute = (value: string) => (value ? ` class="${escapeText(value)}"` : '');
  const html: Record<RecordType, () => string> = {
    heading: () => {
      const level = /^h[1-6]$/.test(title) ? title : 'h2';
      return `<${level}${attribute(classes)}>${escapeText(body)}</${level}>`;
    },
    paragraph: () => `<p${attribute(classes)}>${body}</p>`,
    math: () => `<div${attribute(/(^|\s)math-display(\s|$)/.test(classes) ? classes : `math-display ${classes}`.trim())}>${body}</div>`,
    callout: () => `<div${attribute(classes || 'callout')}>${body}</div>`,
    mermaid: () => `<div class="mermaid-wrap">\n<div class="mermaid-label">${escapeText(title || 'Mermaid diagram')}</div>\n<pre class="mermaid">${escapeText(body)}</pre>\n</div>`,
    break: () => body || '<hr class="slide-break">',
    table: () => body,
    html: () => body,
  };
  return `${html[type]()}\n`;
}

export const newBlock = (type: 'paragraph' | 'math') =>
  type === 'math' ? '<div class="math-display">\\[ x^2+y^2=1 \\]</div>\n' : '<p>New paragraph block.</p>\n';

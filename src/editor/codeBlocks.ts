// The Code Blocks tab of v4.9.22: the blocks of a lesson that have source of their own, and what can
// be done with one. Sections are parsed in an inert document; nothing in them runs.
import { ARQUERO_EXAMPLE, BOARD_CODE } from './snippets';
import type { LessonSection } from '../lessons/types';
import { isBoardName } from '../renderers/jsxgraph/boardNames';
import { ACTUARIAL_SELECTOR } from '../renderers/actuarial/tags';
import { nameOfComponent } from './actuarial';

export const CODE_TYPES = {
  mermaid: { label: 'Mermaid', selector: 'pre.mermaid' },
  plotly: { label: 'Plotly', selector: '.explore-widget[data-explore]' },
  jsxgraph: { label: 'JSXGraph', selector: '.jsx-wrap[data-jsx], .jxgbox[data-init]' },
  arquero: { label: 'Arquero', selector: '.aq-wrap' },
  manim: { label: 'Manim video', selector: '.manim-slot' },
  svg: { label: 'SVG', selector: '.svg-wrap, svg' },
  actuarial: { label: 'Actuarial notation', selector: ACTUARIAL_SELECTOR },
} as const;
export type CodeType = keyof typeof CODE_TYPES;
export type CodeBlock = { sectionIndex: number; section: string; type: CodeType; index: number; name: string; code: string };

const parse = (content: string) => new DOMParser().parseFromString(`<body>${content}`, 'text/html').body;

function nodes(body: HTMLElement, type: CodeType): Element[] {
  const found = [...body.querySelectorAll(CODE_TYPES[type].selector)];
  // The drawing inside a titled SVG block is part of that block.
  return type === 'svg' ? found.filter((node) => !(node.localName === 'svg' && node.closest('.svg-wrap'))) : found;
}

function nameOf(type: CodeType, node: Element, index: number): string {
  const data = (node as HTMLElement).dataset ?? {};
  const text = (element: Element | null | undefined) => element?.textContent?.trim();
  const own: Record<CodeType, string | null | undefined> = {
    mermaid: text(node.closest('.mermaid-wrap')?.querySelector('.mermaid-label')),
    plotly: data.title,
    jsxgraph: data.title || data.jsx || data.init,
    arquero: data.aqTitle || data.title,
    manim: text(node.querySelector('.manim-header')),
    svg: data.title || node.getAttribute('aria-label'),
    actuarial: nameOfComponent(node),
  };
  return own[type] || `${CODE_TYPES[type].label} ${index + 1}`;
}

const SCRIPT = 'script[type="text/arquero"]';
const BOARD_SCRIPT = 'script[type="text/jsxgraph"]';

/** A diagram's text and a block's script are edited on their own; other blocks as HTML. */
function codeOf(type: CodeType, node: Element): string {
  if (type === 'mermaid') return (node.textContent ?? '').trim();
  if (type === 'arquero') return (node.querySelector(SCRIPT)?.textContent ?? '').trim();
  return (type === 'jsxgraph' ? node.querySelector(BOARD_SCRIPT)?.textContent?.trim() : undefined) || node.outerHTML.trim();
}

export function findCodeBlocks(sections: LessonSection[]): CodeBlock[] {
  return sections.flatMap((section, sectionIndex) => {
    const body = parse(section.content);
    return (Object.keys(CODE_TYPES) as CodeType[]).flatMap((type) =>
      nodes(body, type).map((node, index) => ({
        sectionIndex,
        section: section.label || `Section ${sectionIndex + 1}`,
        type,
        index,
        name: nameOf(type, node, index),
        code: codeOf(type, node),
      })),
    );
  });
}

type Place = Pick<CodeBlock, 'type' | 'index'>;

/** As in v4.9.22, the section is written back from the parsed document. */
function change(content: string, { type, index }: Place, apply: (node: Element) => void): string {
  const body = parse(content);
  const node = nodes(body, type)[index];
  if (!node) throw new Error('Code block not found.');
  apply(node);
  return body.innerHTML;
}

/** A diagram's block is its wrapper, when it has one. */
const container = (type: CodeType, node: Element) => (type === 'mermaid' ? (node.closest('.mermaid-wrap') ?? node) : node);

export function replaceBlock(content: string, place: Place, code: string): string {
  return change(content, place, (node) => {
    if (place.type === 'mermaid') {
      node.textContent = code;
      return;
    }
    if (place.type === 'arquero') {
      // Script text is written as it is, so a closing tag in it would end the block.
      if (/<\/script/i.test(code)) throw new Error('Table code cannot contain "</script".');
      let script = node.querySelector(SCRIPT);
      if (!script) {
        script = node.appendChild(node.ownerDocument.createElement('script'));
        script.setAttribute('type', 'text/arquero');
      }
      script.textContent = `\n${code}\n`;
      return;
    }
    const script = place.type === 'jsxgraph' ? node.querySelector(BOARD_SCRIPT) : null;
    if (script && !code.trim().startsWith('<')) {
      if (/<\/script/i.test(code)) throw new Error('Board code cannot contain "</script".');
      script.textContent = `\n${code}\n`;
      return;
    }
    const replacement = parse(code).firstElementChild;
    if (!replacement) throw new Error('Code must contain one valid HTML element.');
    node.replaceWith(replacement);
  });
}

export const duplicateBlock = (content: string, place: Place) =>
  change(content, place, (node) => {
    const block = container(place.type, node);
    block.after(block.cloneNode(true));
  });

export const removeBlock = (content: string, place: Place) => change(content, place, (node) => container(place.type, node).remove());

const DIAGRAM = /^(flowchart|graph|sequenceDiagram|classDiagram|stateDiagram-v2|erDiagram|journey|gantt|pie|mindmap|timeline|quadrantChart|xychart-beta|block-beta|packet-beta)$/i;

const verdict = (ok: boolean, good: string, bad: string) => ({ ok, message: ok ? good : bad });

/** v4.9.22's checks. A built-in board named in data-init, which holds no code, also passes. */
export function validateCode(type: CodeType, code: string): { ok: boolean; message: string } {
  if (!code.trim()) return { ok: false, message: 'Block is empty.' };
  switch (type) {
    case 'mermaid':
      return verdict(DIAGRAM.test(code.trim().split(/\s+/)[0]), 'Mermaid block passes basic validation.', 'Mermaid should start with a valid diagram keyword.');
    case 'plotly':
      return verdict(code.includes('data-explore=') && code.includes('data-fn='), 'Plotly widget passes basic validation.', 'Plotly widget must include data-explore and data-fn attributes.');
    case 'jsxgraph': {
      const named = isBoardName(parse(code).firstElementChild?.getAttribute('data-init'));
      return verdict(named || /board\s*\./.test(code), 'JSXGraph code references board.', 'JSXGraph code should reference board.');
    }
    case 'arquero':
      return verdict(/return\s+/.test(code), 'Arquero code contains a return statement.', 'Arquero code should return HTML, usually renderAqTable(tbl, title).');
    case 'manim':
      return verdict(/<\s*(div|video)\b/i.test(code) && /manim-slot|<\s*video\b/i.test(code), 'Manim video block passes basic validation.', 'Manim block should include .manim-slot or a video element.');
    case 'svg':
      return verdict(/<\s*(svg|div)\b/i.test(code), 'SVG block passes basic validation.', 'SVG block must contain svg or svg-wrap markup.');
    case 'actuarial':
      return verdict(/^<\s*act-[a-z]+\b/i.test(code.trim()), 'Actuarial notation passes basic validation.', 'Actuarial notation must be one act-… element, such as <act-ax x="x"></act-ax>.');
  }
}

/** v4.9.22's examples, with a built-in board where it had board code. */
export function codeExample(type: CodeType): string {
  const examples: Record<CodeType, string> = {
    mermaid: 'flowchart TD\n    A[Start] --> B{Condition}\n    B -->|Yes| C[Result 1]\n    B -->|No| D[Result 2]',
    plotly: `<div class="explore-widget" data-explore="2d"\n  data-title="Quadratic plot"\n  data-params='[{"id":"a","label":"a","min":-3,"max":3,"step":0.1,"value":1}]'\n  data-fn="(x,p) => p.a*x*x"\n  data-xrange="[-3,3]"\n  data-xlabel="x" data-ylabel="y"\n  style="height:260px;">\n</div>`,
    jsxgraph: BOARD_CODE,
    arquero: ARQUERO_EXAMPLE,
    manim: '<div class="manim-slot">\n  <div class="manim-header">scene.mp4 — Manim animation</div>\n  <video controls preload="none" src="scene.mp4"></video>\n</div>',
    svg: '<div class="svg-wrap" data-title="Unit square SVG">\n  <svg viewBox="0 0 120 120" width="240" height="240" role="img" aria-label="Unit square">\n    <rect x="20" y="20" width="80" height="80" fill="none" stroke="currentColor" stroke-width="3"/>\n    <text x="60" y="112" text-anchor="middle" fill="currentColor">unit square</text>\n  </svg>\n</div>',
    actuarial: '<act-annuity x="x" n="n" due role="img" aria-label="Life annuity present value, status x, term n, due"></act-annuity>',
  };
  return examples[type];
}

export const codeHelp: Record<CodeType, string> = {
  mermaid: 'Edit only the diagram body. Valid starts include flowchart TD, stateDiagram-v2, sequenceDiagram, classDiagram and graph LR.',
  plotly: 'Edit the whole explore-widget HTML. It needs data-explore, data-title, data-params, data-fn and ranges.',
  jsxgraph: 'Edit the board code, or a board block that names a built-in board in data-init. It runs in this page, with access to your lessons and notes.',
  arquero: 'Write the table with aq and end with return renderAqTable(tbl, "Title"). It runs in this page, with access to your lessons and notes.',
  manim: 'Edit the whole block: a manim-slot with a manim-header and a video.',
  svg: 'Edit the whole svg or svg-wrap HTML. A viewBox lets it scale.',
  actuarial: 'Edit the whole element: an act-… tag with its attributes, or act-math with a macro. Keep the aria-label: it is what a screen reader says.',
};

// How a lesson divides into slides (v4.9.22 Reveal export and planner; one set of rules for both).
// The author breaks with <!-- slide --> or <hr class="slide-break">. A part too long for one slide
// is split between blocks, and each visual gets a slide of its own.
import type { Lesson } from '../lessons/types';
import { escapeText, questionOptions, stemHtml } from '../quiz/questionText';

export type Slide = { html: string; label: string; visual: boolean; /** Split by length, not by the author. */ automatic: boolean };

/** Score points one slide holds: characters of text, plus extra for what takes more room. */
const ROOM = 1220;
const VISUAL =
  'table, [data-plot], .plot, [data-explore], .explore-widget, .jsx-wrap, .jxgbox, pre.mermaid, .mermaid-wrap, .svg-wrap, svg, .aq-wrap, .stat-block, .manim-slot, .ml-grid, video, canvas';
const HEADING = 'h1, h2, h3, h4';

type Block = { node: Node; element: Element | null; visual: boolean; heading: boolean; score: number };

const has = (element: Element, selector: string) => element.matches(selector) || element.querySelector(selector) !== null;

/** How much of a slide a block takes, counted as v4.9.22 counted it: over the block's HTML. */
function score(html: string): number {
  const count = (pattern: RegExp) => html.match(pattern)?.length ?? 0;
  const text = html.replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  return (
    text.length +
    count(/<tr\b/gi) * 70 +
    count(/<table\b/gi) * 160 +
    count(/\$\$|\\\(|\\\[|class=["'][^"']*katex-display/gi) * 65 +
    count(/class=["'][^"']*callout/gi) * 160
  );
}

function toBlock(node: Node): Block {
  const element = node.nodeType === Node.ELEMENT_NODE ? (node as Element) : null;
  return {
    node,
    element,
    visual: element !== null && has(element, VISUAL),
    heading: element !== null && element.matches(HEADING),
    score: score(element ? element.outerHTML : escapeText(node.textContent ?? '')),
  };
}

function toSlide(blocks: Block[], automatic: boolean): Slide {
  const holder = blocks[0].node.ownerDocument!.createElement('div');
  holder.append(...blocks.map((block) => block.node.cloneNode(true)));
  const heading = holder.querySelector(HEADING);
  const label = ((heading ?? holder).textContent ?? '').replace(/\s+/g, ' ').trim();
  return {
    html: holder.innerHTML,
    label: label.length > 72 ? `${label.slice(0, 69)}…` : label || 'Figure',
    visual: blocks.some((block) => block.visual),
    automatic,
  };
}

export function sectionSlides(content: string): Slide[] {
  const { body } = new DOMParser().parseFromString(`<body>${content}`, 'text/html');
  const slides: Slide[] = [];
  let current: Block[] = [];
  let score = 0;
  let automatic = false;

  /** Ends the slide; headings at its end move on to the block they introduce. */
  const flush = (byAuthor: boolean) => {
    let keep = current.length;
    if (!byAuthor) while (keep > 0 && current[keep - 1].heading) keep -= 1;
    const carried = current.slice(keep);
    if (keep > 0) {
      slides.push(toSlide(current.slice(0, keep), automatic));
      automatic = !byAuthor;
    }
    if (byAuthor) automatic = false;
    current = carried;
    score = carried.reduce((sum, block) => sum + block.score, 0);
  };

  for (const node of body.childNodes) {
    const element = node.nodeType === Node.ELEMENT_NODE ? (node as Element) : null;
    if ((node.nodeType === Node.COMMENT_NODE && node.textContent!.trim() === 'slide') || element?.matches('hr.slide-break')) {
      flush(true);
      continue;
    }
    if (node.nodeType === Node.COMMENT_NODE || (!element && !node.textContent!.trim())) continue;
    const block = toBlock(node);
    if (block.visual || (current.length && score + block.score > ROOM)) flush(false);
    current.push(block);
    score += block.score;
    if (block.visual) flush(false);
  }
  flush(true);
  return slides;
}

/** `warnings` become a last slide, as in v4.9.22. */
export function deckSlides(lesson: Lesson, warnings: string[] = []): string[] {
  const questions = lesson.quiz.map((question, i) => {
    const options = questionOptions(question).map((option) => `<li>${escapeText(option.label)}</li>`);
    const list = options.length ? `<ol type="A">${options.join('')}</ol>` : '';
    return `<h2>Question ${i + 1}</h2><div>${stemHtml(question)}</div>${list}`;
  });
  return [
    `<h1>${escapeText(lesson.title)}</h1>`,
    ...lesson.sections.flatMap((section) => sectionSlides(section.content).map((slide) => slide.html)),
    // One slide for all of them, as in v4.9.22; it scrolls.
    ...(questions.length ? [`<h1>Quiz</h1>${questions.join('')}`] : []),
    ...(warnings.length ? [`<h2>Export Diagnostics</h2><ul>${warnings.map((one) => `<li>${escapeText(one)}</li>`).join('')}</ul>`] : []),
  ];
}

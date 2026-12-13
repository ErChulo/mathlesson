// The export diagnostics of v4.9.22: layout risks to look at before handing a file out.
import { sectionSlides } from '../deck/slides';
import type { Lesson } from '../lessons/types';

const parse = (html: string) => new DOMParser().parseFromString(`<body>${html}`, 'text/html').body;
const textLength = (html: string) => (parse(html).textContent ?? '').replace(/\s+/g, ' ').trim().length;
const count = (html: string, selector: string) => parse(html).querySelectorAll(selector).length;
const VISUALS = '.plot, [data-plot], .explore-widget, .jsx-wrap, .jxgbox, .mermaid-wrap, pre.mermaid, .svg-wrap, .stat-block, .aq-wrap, .manim-slot, .ml-grid';
/** Outermost matches only: a diagram in its wrapper is one visual. */
const visuals = (html: string) => [...parse(html).querySelectorAll(VISUALS)].filter((node) => !node.parentElement?.closest(VISUALS)).length;
const labelOf = (lesson: Lesson, i: number) => lesson.sections[i].label || `Section ${i + 1}`;

export function studentWarnings(lesson: Lesson): string[] {
  const out: string[] = [];
  if (!lesson.title) out.push('Student export has no lesson title.');
  if (!lesson.sections.length) out.push('Student export has no sections.');
  lesson.sections.forEach(({ content }, i) => {
    const label = labelOf(lesson, i);
    if (!content.trim()) out.push(`${label}: section content is empty.`);
    if (textLength(content) > 3600) out.push(`${label}: long section may be difficult for students on phones.`);
    if (count(content, 'table') && count(content, 'tr') > 35) out.push(`${label}: table is large and may require horizontal scrolling.`);
    if (count(content, '.ml-grid') > 2) out.push(`${label}: multiple grid blocks should be checked for student viewport behavior.`);
    if (visuals(content) > 3) out.push(`${label}: many visual/runtime/grid blocks may make the student file heavy.`);
  });
  return out;
}

export function deckWarnings(lesson: Lesson): string[] {
  const out: string[] = [];
  lesson.sections.forEach(({ content }, i) => {
    const label = labelOf(lesson, i);
    const slides = sectionSlides(content);
    const authored = content.split(/<!--\s*slide\s*-->|<hr[^>]*class=["'][^"']*slide-break[^>]*>/i).filter((part) => part.trim()).length;
    if (slides.length > authored) out.push(`${label}: auto-split planned ${authored} authored chunk(s) into ${slides.length} slide(s).`);
    if (authored === 1 && textLength(content) > 2200) out.push(`${label}: add explicit <!-- slide --> breaks for more predictable slide export.`);
    slides.forEach(({ html }, j) => {
      const slide = `${label} planned slide ${j + 1}`;
      const equations = html.match(/\$\$|\\\(|\\\[/g)?.length ?? 0;
      if (textLength(html) > 1450) out.push(`${slide} is text-heavy.`);
      if (count(html, 'table') && count(html, 'tr') > 16) out.push(`${slide} has a large table; use a dedicated authored slide.`);
      if (visuals(html) > 1) out.push(`${slide} still contains multiple visual blocks.`);
      if (equations > 7) out.push(`${slide} contains many equations; split derivations across slides.`);
    });
  });
  return out;
}

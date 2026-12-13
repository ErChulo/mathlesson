// The v4.9.22 lesson planner: what each section holds, its teaching role and suggested edits.
import type { Lesson, LessonSection } from '../lessons/types';

export type Counts = { text: number; equations: number; visuals: number; callouts: number; tables: number; rows: number };
export type Risk = 'low' | 'medium' | 'high';
export type Action = { token: string; text: string };
export type SectionPlan = { label: string; role: string; risk: Risk; counts: Counts; actions: Action[] };

const VISUALS = '.plot, .explore-widget, [data-explore], [data-plot], .jsx-wrap, .jxgbox, .mermaid-wrap, pre.mermaid, .svg-wrap, svg, .stat-block, .aq-wrap, .manim-slot, video';

type Read = Counts & { words: string; exercise: boolean };

function read(content: string): Read {
  const { body } = new DOMParser().parseFromString(`<body>${content}`, 'text/html');
  const words = (body.textContent ?? '').replace(/\s+/g, ' ').trim();
  return {
    words,
    exercise: Boolean(body.querySelector('.exercise-widget, .callout.exr')),
    text: words.length,
    equations: (content.match(/\$\$[\s\S]*?\$\$|\\\(|\\\[/g) ?? []).length,
    // A wrapper and what it wraps are one visual.
    visuals: [...body.querySelectorAll(VISUALS)].filter((element) => !element.parentElement?.closest(VISUALS)).length,
    callouts: body.querySelectorAll('.callout').length,
    tables: body.querySelectorAll('table').length,
    rows: body.querySelectorAll('tr').length,
  };
}

/** From what the learner reads and the blocks present; v4.9.22 also matched class names (`quiz-meta`). */
function roleOf(section: LessonSection, { words, exercise, visuals }: Read, index: number, total: number): string {
  const hay = `${String(section.title ?? section.label)} ${words}`.toLowerCase();
  if (exercise || /exercise|practice|problem|quiz|check|answer/.test(hay)) return 'Practice / check';
  if (/proof|derive|derivation|identity|theorem/.test(hay)) return 'Derivation / theorem';
  if (/example|worked/.test(hay)) return 'Worked example';
  if (visuals > 0 || /plot|graph|diagram|visual|geometry/.test(hay)) return 'Visual exploration';
  if (/definition|define|concept|overview/.test(hay) || index === 0) return 'Concept setup';
  if (index === total - 1) return 'Application / synthesis';
  return 'Exposition';
}

function riskOf({ text, equations, visuals, callouts, rows }: Counts): Risk {
  const score = text + equations * 90 + visuals * 420 + callouts * 120 + rows * 40;
  if (score > 2100 || visuals > 2) return 'high';
  return score > 1250 || equations > 6 || visuals > 1 ? 'medium' : 'low';
}

function actionsFor(counts: Read, role: string, index: number): Action[] {
  const actions: Action[] = [];
  const add = (when: boolean, token: string, text: string) => {
    if (when) actions.push({ token, text });
  };
  add(index === 0 && !/objective|goal|you will|we will|learn/i.test(counts.words), 'objective', 'Add a short objective callout near the top so the learner knows what the section is for.');
  add(counts.text > 950, 'split', 'The section is text-heavy. Split it into smaller teaching units.');
  add(counts.equations > 5, 'math steps', 'Group derivations into named steps, or move later steps after a slide break.');
  add(counts.visuals > 1, 'visual load', 'Use one major graph or diagram per block.');
  add(
    !counts.exercise && !/exercise|practice|problem|check|answer/i.test(counts.words) && /Concept|Derivation|Visual|Exposition/.test(role),
    'practice',
    'Add an inline exercise, a quick check or a worked example before the section ends.',
  );
  add(counts.callouts === 0 && /Concept|Derivation/.test(role), 'callout', 'Use a definition, theorem or example callout to show the teaching role.');
  add(!actions.length, 'ok', 'The teaching flow is acceptable.');
  return actions.slice(0, 4);
}

export function planLesson({ sections }: Lesson): SectionPlan[] {
  return sections.map((section, index) => {
    const found = read(section.content);
    const { words: _words, exercise: _exercise, ...counts } = found;
    const role = roleOf(section, found, index, sections.length);
    return { label: section.label || `Section ${index + 1}`, role, risk: riskOf(counts), counts, actions: actionsFor(found, role, index) };
  });
}

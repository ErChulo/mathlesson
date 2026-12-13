import { describe, expect, it } from 'vitest';
import { builtinLessons } from '../lessons/builtin';
import type { Lesson } from '../lessons/types';
import { planLesson } from './planner';

const lesson = (...contents: string[]): Lesson => ({
  schemaVersion: 'mathlesson.lesson.v1',
  title: 'T',
  audio: { src: '', label: '' },
  sections: contents.map((content, i) => ({ id: `s${i}`, label: `§${i + 1}`, content })),
  quiz: [],
});

describe('lesson planner (v4.9.22 rules)', () => {
  it('counts what a section holds, once each', () => {
    const [plan] = planLesson(
      lesson('<div class="callout def">$$a$$ and \\(b\\)</div><div class="mermaid-wrap"><pre class="mermaid">x</pre></div><table><tr><td>1</td></tr></table>'),
    );

    expect(plan.counts).toMatchObject({ callouts: 1, equations: 2, visuals: 1, tables: 1 });
  });

  it('names the role of a section', () => {
    const roles = planLesson(lesson('<p>Hello</p>', '<p>A proof follows.</p>', '<p>Try this exercise.</p>', '<p>Look at this graph.</p>', '<p>Closing words.</p>')).map(
      (plan) => plan.role,
    );

    expect(roles).toEqual(['Concept setup', 'Derivation / theorem', 'Practice / check', 'Visual exploration', 'Application / synthesis']);
  });

  it('reads roles from what the learner sees, not from class names', () => {
    const roles = planLesson(
      lesson('<p>Intro</p>', '<p class="quiz-meta">Demo</p><div data-plot="x"></div>', '<div class="exercise-widget" data-answer="1"></div>', '<p>End</p>'),
    ).map((plan) => plan.role);

    expect(roles.slice(1, 3)).toEqual(['Visual exploration', 'Practice / check']);
  });

  it('suggests edits, at most four, and says when there are none', () => {
    const [first] = planLesson(lesson(`<p>${'word '.repeat(300)}</p>`, '<p>x</p>'));
    expect(first.actions.map((action) => action.token)).toEqual(['objective', 'split', 'practice', 'callout']);
    expect(first.risk).toBe('medium');

    const [fine] = planLesson(lesson('<div class="callout ex">Goal: learn. Exercise: try.</div>'));
    expect(fine.actions.map((action) => action.token)).toEqual(['ok']);
    expect(fine.risk).toBe('low');
  });

  it('plans every built-in lesson', () => {
    for (const builtin of Object.values(builtinLessons)) expect(planLesson(builtin)).toHaveLength(builtin.sections.length);
  });
});

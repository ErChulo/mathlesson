import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';
import { builtinLessons } from './builtin';

// Read-only golden comparison with the preserved baseline. Production code never imports it.
const legacy = readFileSync(resolve(process.cwd(), 'legacy/mathlesson-v4.9.22/mathlesson.v4.9.22.html'), 'utf8');
const start = legacy.indexOf('const LESSONS = {');
const end = legacy.indexOf('}; // end LESSONS');
type Legacy = {
  title: string;
  audio: unknown;
  sections: Array<{ id: string; label: string; contentId: string }>;
  quiz: unknown[];
};
const baseline = runInNewContext(`(${legacy.slice(start + 'const LESSONS = '.length, end + 1)})`) as Record<string, Legacy>;
const template = (id: string) => legacy.split(`<template id="${id}">`)[1].split('</template>')[0];
// The strings this port corrects (see "delimiters" below); everything else must match exactly.
const corrected = new Set(['demo.3', 'annuity.2']);

describe('built-in lessons', () => {
  it('has the legacy lessons in the legacy order', () => {
    expect(Object.keys(builtinLessons)).toEqual(Object.keys(baseline));
  });

  it.each(Object.keys(baseline))('%s matches the baseline title, audio, sections and quiz', (key) => {
    const lesson = builtinLessons[key];
    const old = baseline[key];
    expect(lesson.title).toBe(old.title);
    expect(lesson.audio).toEqual({ ...(old.audio as object) });
    expect(lesson.sections).toEqual(old.sections.map((s) => ({ id: s.id, label: s.label, content: template(s.contentId) })));
    expect(lesson.quiz).toHaveLength(old.quiz.length);
    old.quiz.forEach((question, i) => {
      if (!corrected.has(`${key}.${i}`)) expect(lesson.quiz[i]).toEqual(JSON.parse(JSON.stringify(question)));
    });
  });

  it('delimiters: math in quiz strings keeps its backslashes (legacy shows "(e^{ipi} + 1 =)")', () => {
    expect(builtinLessons.demo.quiz[3].stem).toBe("Euler's identity: \\(e^{i\\pi} + 1 =\\)");
    expect(builtinLessons.demo.quiz[3].feedback).toBe('\\(e^{i\\pi} = \\cos\\pi + i\\sin\\pi = -1\\), so \\(e^{i\\pi}+1=0\\).');
    expect(builtinLessons.annuity.quiz[2].stem).toContain('APV of \\(\\$1\\) per year');
  });
});

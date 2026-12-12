import { describe, expect, it } from 'vitest';
import { builtinLessons } from './builtin';
import { exportFilename, exportPayload, lessonFingerprint, parseImport } from './importExport';

const lesson = (over: Record<string, unknown> = {}) => ({ title: 'T', sections: [{ id: 'a', label: 'A', content: '<p>x</p>' }], quiz: [], ...over });
const parse = (value: unknown) => parseImport(JSON.stringify(value), 'file.json');

describe('parseImport (legacy normalizeImportedLesson)', () => {
  it('reads a lesson, wrapped or not', () => {
    expect(parse(lesson()).lesson.title).toBe('T');
    expect(parse({ lesson: lesson() }).lesson.sections[0].id).toBe('a');
  });

  it.each([
    ['not JSON', '{'],
    ['not a lesson', '{"title":"T"}'],
    ['a list', '[]'],
    ['sections that are not objects', '{"sections":[1],"quiz":[]}'],
  ])('rejects %s, naming the file', (_, text) => {
    expect(() => parseImport(text, 'file.json')).toThrow(/^file\.json: /);
  });

  it('makes section ids safe: they end up in element ids, selectors and storage keys', () => {
    const ids = ['ok_1', 'a b', 'x"]{}<>', 'quiz', 'toc', 'calculator', '1st', 'a-b', 's-quiz', 'a-b'];
    const result = parse(lesson({ sections: ids.map((id) => ({ id, content: '' })) })).lesson.sections.map((section) => section.id);

    for (const id of result) expect(id).toMatch(/^[A-Za-z][A-Za-z0-9_-]*$/);
    for (const reserved of ['quiz', 'toc', 'calculator']) expect(result).not.toContain(reserved);
    expect(new Set(result).size).toBe(ids.length);
    // A safe id is kept; one that collides after cleaning gets a suffix.
    expect([result[0], result[1], result[7]]).toEqual(['ok_1', 'a-b', 'a-b-2']);
  });

  it('gives a lesson without sections one to stand on', () => {
    expect(parse(lesson({ sections: [] })).lesson.sections).toHaveLength(1);
  });

  it('fills built-in template content, as v4.9.22 did', () => {
    const { lesson: imported } = parse(lesson({ sections: [{ id: 'o', contentId: 'tpl-demo-overview' }] }));

    expect(imported.sections[0].content).toContain('Callout Types');
  });
});

describe('fingerprint and export', () => {
  it('matches the same content and tells different content apart', () => {
    const one = parse(lesson()).lesson;

    expect(lessonFingerprint(parse(lesson({ audio: { src: 'other' } })).lesson)).toBe(lessonFingerprint(one));
    expect(lessonFingerprint(parse(lesson({ title: 'U' })).lesson)).not.toBe(lessonFingerprint(one));
    expect(lessonFingerprint(parse(lesson({ quiz: [{ type: 'tf' }] })).lesson)).not.toBe(lessonFingerprint(one));
  });

  it('a built-in lesson survives export and import, with its figures', () => {
    const demo = builtinLessons.demo;
    const exported = exportPayload(demo, { key: 'demo', builtIn: true });
    const { lesson: back } = parse(exported);

    expect(exported).toMatchObject({ exportedFrom: 'mathlesson-react', source: 'built-in', figuresFrom: 'demo' });
    expect(back.sections).toEqual(demo.sections);
    expect(back.quiz).toEqual(demo.quiz);
    expect(back.figuresFrom).toBe('demo');
  });

  it('keeps properties it does not know, without running them', () => {
    const legacy = lesson({ plots: { p: 'function(){ window.__pwned = 1 }' }, custom: { n: 1 } });
    const { lesson: imported } = parse(legacy);

    expect(exportPayload(imported, { key: 'user_1', builtIn: false })).toMatchObject({ source: 'imported', custom: { n: 1 }, plots: (legacy as Record<string, unknown>).plots });
    expect((window as unknown as { __pwned?: number }).__pwned).toBeUndefined();
  });

  it('names the file after the title, as v4.9.22 did', () => {
    expect(exportFilename('Life Annuities: ä/1')).toBe('Life_Annuities____1.json');
    expect(exportFilename('')).toBe('lesson.json');
  });
});

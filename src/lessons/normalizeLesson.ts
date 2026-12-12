import type { Lesson, LessonSection, QuizQuestion } from './types';

export const LESSON_SCHEMA_VERSION = 'mathlesson.lesson.v1';

export type NormalizedLesson = { lesson: Lesson; diagnostics: string[] };

type Raw = Record<string, unknown>;

function isObject(value: unknown): value is Raw {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function text(value: unknown, fallback: string): string {
  return typeof value === 'string' && value ? value : fallback;
}

/**
 * Turns parsed JSON into a Lesson. Throws `Invalid lesson JSON` unless there are `sections` and
 * `quiz` arrays of objects. Unknown properties are kept; the input is not modified.
 */
export function normalizeLesson(input: unknown, templates: Record<string, string> = {}): NormalizedLesson {
  const raw = isObject(input) && isObject(input.lesson) ? input.lesson : input;
  if (!isObject(raw) || !Array.isArray(raw.sections) || !Array.isArray(raw.quiz)) throw new Error('Invalid lesson JSON');
  if (![...raw.sections, ...raw.quiz].every(isObject)) throw new Error('Invalid lesson JSON');

  // A JSON copy: lesson data is JSON, and nothing is shared with the caller.
  const copy = JSON.parse(JSON.stringify(raw)) as Raw & { sections: Raw[]; quiz: QuizQuestion[] };
  const diagnostics: string[] = [];

  const schemaVersion = text(copy.schemaVersion, LESSON_SCHEMA_VERSION);
  if (schemaVersion !== LESSON_SCHEMA_VERSION) diagnostics.push(`Unrecognized lesson schema version: ${schemaVersion}.`);

  const takenIds = new Set(copy.sections.map((section) => text(section.id, '')));
  const usedIds = new Set<string>();

  const sections = copy.sections.map((section, index): LessonSection => {
    const out: Raw = { ...section };
    let id = text(out.id, `imported_s${index}`);
    if (usedIds.has(id)) {
      let suffix = 2;
      while (takenIds.has(`${id}-${suffix}`) || usedIds.has(`${id}-${suffix}`)) suffix += 1;
      diagnostics.push(`Duplicate section id "${id}" renamed to "${id}-${suffix}".`);
      id = `${id}-${suffix}`;
    }
    usedIds.add(id);

    let content = text(out.content, '');
    const contentId = text(out.contentId, '');
    if (!content && contentId) {
      if (Object.hasOwn(templates, contentId)) {
        content = templates[contentId];
        delete out.contentId;
      } else {
        diagnostics.push(`Section "${id}" refers to unknown content "${contentId}".`);
      }
    }
    return { ...out, id, label: text(out.label, `§${index + 1}`), content };
  });

  const audio = isObject(copy.audio) ? copy.audio : {};
  return {
    lesson: {
      ...copy,
      schemaVersion,
      title: text(copy.title, 'Imported Lesson'),
      audio: { ...audio, src: text(audio.src, ''), label: text(audio.label, 'Narration') },
      sections,
    },
    diagnostics,
  };
}

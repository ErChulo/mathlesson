// Reading and writing lesson files (v4.9.22 editorImport and buildLessonExportPayload). A file is
// untrusted data: nothing in it is run, and its HTML is sanitized where it is shown.
import { version } from '../../package.json';
import { advancedPanels } from '../app/advancedPanels';
import { templates } from './builtin';
import { normalizeLesson } from './normalizeLesson';
import type { Lesson } from './types';

/** Above this a lesson would not fit in browser storage anyway. */
const MAX_CHARACTERS = 5_000_000;
/** The app's own panel ids (App.tsx, advancedPanels.ts). */
const RESERVED = new Set(['toc', 'quiz', ...advancedPanels.map((panel) => panel.id as string)]);

export function parseImport(text: string, filename: string): { lesson: Lesson; diagnostics: string[] } {
  try {
    if (text.length > MAX_CHARACTERS) throw new Error('The file is too large.');
    const { lesson, diagnostics } = normalizeLesson(JSON.parse(text), templates);
    return { lesson: { ...lesson, sections: safeSections(lesson) }, diagnostics };
  } catch (cause) {
    throw new Error(`${filename}: ${cause instanceof Error ? cause.message : String(cause)}`, { cause });
  }
}

/** Section ids reach element ids, CSS selectors and panel names, so they are reduced to a safe form. */
function safeSections({ sections }: Lesson): Lesson['sections'] {
  if (!sections.length) return [{ id: 's-empty', label: '§1', content: '<p>This lesson has no sections.</p>' }];
  const used = new Set<string>();
  return sections.map((section) => {
    let base = section.id.replace(/[^A-Za-z0-9_-]+/g, '-');
    // Safe ids are kept, so a lesson keeps them through export and import.
    if (!/^[A-Za-z]/.test(base) || RESERVED.has(base)) base = `s-${base}`;
    let id = base;
    for (let suffix = 2; used.has(id); suffix += 1) id = `${base}-${suffix}`;
    used.add(id);
    return { ...section, id };
  });
}

/** What v4.9.22 compared to tell whether a lesson was already imported. */
export function lessonFingerprint({ title, sections, quiz }: Lesson): string {
  return JSON.stringify([
    title,
    sections.map((section) => [section.label, String(section.title ?? ''), section.content.slice(0, 400)]),
    quiz.map((question) => [question.type ?? '', String(question.stem ?? question.stemHtml ?? '').slice(0, 200)]),
  ]);
}

/** A short name for a lesson that was never saved, from what tells lessons apart (FNV-1a). */
function draftKey(lesson: Lesson): string {
  let hash = 0x811c9dc5;
  for (const character of lessonFingerprint(lesson)) hash = Math.imul(hash ^ character.codePointAt(0)!, 0x01000193);
  return `draft_${(hash >>> 0).toString(36)}`;
}

export function exportPayload(lesson: Lesson, { key, builtIn }: { key: string; builtIn: boolean }) {
  return {
    ...lesson,
    exportedFrom: 'mathlesson-react',
    source: builtIn ? 'built-in' : 'imported',
    lessonKey: key || draftKey(lesson),
    // Built-in charts and tables are app data, not lesson data: the file names whose they are.
    ...(builtIn ? { figuresFrom: key } : {}),
  };
}

export const filenameStem = (title: string) => (title || 'lesson').replace(/[^a-z0-9]/gi, '_');
export const exportFilename = (title: string) => `${filenameStem(title)}.json`;

/** Downloaded pages are named as v4.9.22 named them. */
export const studentFilename = (title: string) => {
  const stem = (title.trim() || 'MathLesson').replace(/[<>:"/\\|?*\x00-\x1F]+/g, ' ').replace(/\s+/g, '_').replace(/^\.+|\.+$/g, '').slice(0, 90);
  return `${stem || 'MathLesson'}.v${version}.html`;
};
export const deckFilename = (title: string) =>
  `${title.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'mathlesson'}.reveal.html`;

export function downloadFile(content: string, type: string, name: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}

export function downloadLesson(lesson: Lesson, origin: { key: string; builtIn: boolean }) {
  downloadFile(JSON.stringify(exportPayload(lesson, origin), null, 2), 'application/json', exportFilename(lesson.title));
}

function readText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error(`${file.name}: could not be read.`));
    reader.readAsText(file);
  });
}

export type ImportOutcome = { added: Lesson[]; duplicates: number; errors: string[] };

/** Reads the files in order; a bad one does not stop the others. */
export async function importFiles(files: File[], existing: Lesson[]): Promise<ImportOutcome> {
  const seen = new Set(existing.map(lessonFingerprint));
  const outcome: ImportOutcome = { added: [], duplicates: 0, errors: [] };
  for (const file of files) {
    try {
      const { lesson } = parseImport(await readText(file), file.name);
      const fingerprint = lessonFingerprint(lesson);
      if (seen.has(fingerprint)) outcome.duplicates += 1;
      else {
        seen.add(fingerprint);
        outcome.added.push(lesson);
      }
    } catch (cause) {
      outcome.errors.push((cause as Error).message);
    }
  }
  return outcome;
}

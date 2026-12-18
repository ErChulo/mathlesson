// Where inserted HTML goes: at a place in a section's text, or, from the calculator and the
// statistics panel, at the end of the section selected in the editor's stored draft.
import { storageKeys } from '../app/storageKeys';
import { isDraft } from './draft';

/** `html` on lines of its own at `at`. */
export function insertAt(content: string, at: number, html: string): string {
  const before = content.slice(0, at);
  return `${before}${before && !before.endsWith('\n') ? '\n' : ''}${html}${content.slice(at)}`;
}

/** `html` as it is, at `at`: for a symbol inside a sentence, which a line break would split. */
export const insertInline = (content: string, at: number, html: string) => `${content.slice(0, at)}${html}${content.slice(at)}`;

/** Returns what happened, to show. */
export function insertIntoDraft(html: string): string {
  const nothing = 'Nothing is open to insert into. Open or create a lesson in the Lesson editor first.';
  try {
    const draft: unknown = JSON.parse(window.localStorage.getItem(storageKeys.draft) ?? 'null');
    if (!isDraft(draft) || !draft) return nothing;
    const index = Math.min(draft.section ?? 0, draft.lesson.sections.length - 1);
    const sections = draft.lesson.sections.map((section, i) => (i === index ? { ...section, content: insertAt(section.content, section.content.length, html) } : section));
    window.localStorage.setItem(storageKeys.draft, JSON.stringify({ ...draft, lesson: { ...draft.lesson, sections } }));
    return `Added to "${sections[index].label}" in the editor. Save the lesson there to keep it.`;
  } catch {
    return 'Could not insert: browser storage is not available or is full.';
  }
}

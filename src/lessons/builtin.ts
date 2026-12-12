// The built-in lessons of v4.9.22, copied as data. Section HTML lives in builtin/templates/.
import data from './builtin/lessons.json';
import { normalizeLesson } from './normalizeLesson';
import type { Lesson } from './types';

const files = import.meta.glob<string>('./builtin/templates/*.html', { query: '?raw', import: 'default', eager: true });

export const templates: Record<string, string> = Object.fromEntries(
  Object.entries(files).map(([path, html]) => [path.slice(path.lastIndexOf('/') + 1, -'.html'.length), html]),
);

export const builtinLessons: Record<string, Lesson> = Object.fromEntries(
  Object.entries(data).map(([key, raw]) => [key, normalizeLesson(raw, templates).lesson]),
);

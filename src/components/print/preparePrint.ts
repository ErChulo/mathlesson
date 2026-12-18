// Fetches and computes, ahead of time, all that drawing this lesson waits for. The browser's Print
// menu cannot be delayed: what is not ready when it is chosen is missing from the paper.
import { readRendererPalette } from '../../design/tokens';
import type { Lesson } from '../../lessons/types';
import { loadActuarial, usesActuarial } from '../../renderers/actuarial/load';
import { loadKatex } from '../../renderers/katex/load';
import { loadBoardRuntime } from '../../renderers/jsxgraph/jsxgraphAdapter';
import { mermaidAdapter } from '../../renderers/mermaid/mermaidAdapter';
import { loadBoards, loadPlotly, loadTables } from '../../scripts/native';
import { loadSlotView } from '../lesson/LessonContent';
import { prepareSection, type Slot } from '../lesson/prepareSection';

/** Diagrams are drawn for paper, which is light. */
function paperPalette() {
  const root = document.documentElement;
  const theme = root.dataset.theme;
  root.dataset.theme = 'light';
  const palette = readRendererPalette();
  if (theme === undefined) delete root.dataset.theme;
  else root.dataset.theme = theme;
  return palette;
}

export async function preparePrint(lesson: Lesson, figuresKey: string): Promise<void> {
  const sections = lesson.sections.map((section) => ({ id: section.id, slots: prepareSection(section.content, figuresKey, lesson.tables, lesson.plots).slots }));
  const kinds = new Set<Slot['kind']>(sections.flatMap(({ slots }) => slots.map((slot) => slot.kind)));
  const has = (...wanted: Slot['kind'][]) => wanted.some((kind) => kinds.has(kind));

  const wanted: Array<() => Promise<unknown>> = [loadKatex];
  if (lesson.sections.some((section) => usesActuarial(section.content))) wanted.push(loadActuarial);
  if (kinds.size) {
    const { blockLoaders } = await loadSlotView();
    wanted.push(...[...kinds].flatMap((kind) => blockLoaders[kind] ?? []));
  }
  if (has('figure', 'script-plot', 'explore', 'statistics')) wanted.push(loadPlotly);
  if (has('board')) wanted.push(loadBoards, loadBoardRuntime);
  if (has('arquero')) wanted.push(loadTables);
  // One that fails says so where it is shown.
  await Promise.allSettled(wanted.map((load) => load()));

  for (const { id, slots } of sections) {
    for (const [index, slot] of slots.entries()) {
      if (slot.kind !== 'mermaid' || !slot.source) continue;
      const sourceId = `mermaid-print-${id}-${index}`;
      await mermaidAdapter.prerender({ sourceId, diagramId: sourceId, source: slot.source.trim(), theme: 'light' }, paperPalette()).catch(() => undefined);
    }
  }
}

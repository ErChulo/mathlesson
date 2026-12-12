import { lazy, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { LessonFigures } from '../../lessons/builtin/figures';
import { prepareSection, type Slot } from './prepareSection';
import { focusScrollers } from './scrollFocus';

// Loaded when a section needs them, so their adapters stay out of the initial chunk (gate G6).
const MermaidBlock = lazy(() => import('../renderers/MermaidBlock').then((m) => ({ default: m.MermaidBlock })));
const PlotlyBlock = lazy(() => import('../renderers/PlotlyBlock').then((m) => ({ default: m.PlotlyBlock })));

const ExerciseBlock = lazy(() => import('./ExerciseBlock').then((m) => ({ default: m.ExerciseBlock })));

const GeometryBlock = lazy(() => import('./GeometryBlock').then((m) => ({ default: m.GeometryBlock })));

type LessonContentProps = {
  content: string;
  figures: LessonFigures;
  lessonId: string;
  sectionId: string;
  theme: 'light' | 'dark';
  layoutKey: string;
};

/** Mount with a key per lesson and section: the DOM below is owned here, not by React. */
export function LessonContent({ content, figures, ...context }: LessonContentProps) {
  const prepared = useMemo(() => prepareSection(content, figures), [content, figures]);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [hosts, setHosts] = useState<Element[]>([]);

  useLayoutEffect(() => {
    const container = containerRef.current!;
    container.replaceChildren(prepared.fragment.cloneNode(true));
    setHosts([...container.querySelectorAll('[data-ml-slot]')]);
  }, [prepared]);

  useEffect(() => {
    let cancelled = false;
    void import('../../renderers/katex/katexRuntime').then(({ typesetMath }) => {
      if (cancelled || !containerRef.current) return;
      typesetMath(containerRef.current);
      focusScrollers(containerRef.current);
    });
    return () => {
      cancelled = true;
    };
  }, [prepared]);

  // What overflows changes with the viewport and the layout.
  useEffect(() => {
    const container = containerRef.current;
    if (!container || typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(() => focusScrollers(container));
    observer.observe(container);
    return () => observer.disconnect();
  }, [prepared]);

  return (
    <>
      <div ref={containerRef} className="lesson-content" />
      {hosts.map((host) => {
        const index = Number(host.getAttribute('data-ml-slot'));
        const slot = prepared.slots[index];
        return slot
          ? createPortal(
              <Suspense fallback={null}>
                <SlotView slot={slot} index={index} {...context} />
              </Suspense>,
              host,
              String(index),
            )
          : null;
      })}
    </>
  );
}

function SlotView({
  slot,
  index,
  lessonId,
  sectionId,
  theme,
  layoutKey,
}: { slot: Slot; index: number } & Omit<LessonContentProps, 'content' | 'figures'>) {
  if (slot.kind === 'mermaid') {
    const id = `mermaid-${lessonId}-${sectionId}-${index}`;
    return <MermaidBlock lessonId={lessonId} sectionId={sectionId} theme={theme} source={{ sourceId: id, diagramId: id, source: slot.source }} />;
  }
  if (slot.kind === 'plot') {
    return <PlotlyBlock layoutKey={layoutKey} lessonId={lessonId} sectionId={sectionId} source={slot.source} theme={theme} />;
  }
  if (slot.kind === 'board') {
    return <GeometryBlock {...slot} sourceId={`board-${lessonId}-${sectionId}-${index}`} lessonId={lessonId} sectionId={sectionId} theme={theme} />;
  }
  if (slot.kind === 'exercise') {
    return <ExerciseBlock exercise={slot.exercise} sourceId={`exercise-${lessonId}-${sectionId}-${index}`} lessonId={lessonId} sectionId={sectionId} />;
  }
  if (slot.kind === 'table') {
    return (
      <div className="table-scroll">
        <table>
          {slot.table.caption ? <caption>{slot.table.caption}</caption> : null}
          <thead>
            <tr>
              {slot.table.columns.map((column) => (
                <th key={column} scope="col">
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {slot.table.rows.map((row) => (
              <tr key={row[0]}>
                {row.map((cell, i) => (
                  <td key={slot.table.columns[i]}>{cell}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }
  return (
    <p className="unsupported-block" role="note">
      {slot.label} is not available in this version yet.
    </p>
  );
}

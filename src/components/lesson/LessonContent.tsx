import { lazy, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { prepareSection, type Slot } from './prepareSection';
import { focusScrollers } from './scrollFocus';
import { prepareVideos } from './videoBlocks';

// Loaded when a section needs them, so their adapters stay out of the initial chunk (gate G6).
const MermaidBlock = lazy(() => import('../renderers/MermaidBlock').then((m) => ({ default: m.MermaidBlock })));
const FigureBlock = lazy(() => import('./FigureBlock'));
// Loaded only for lessons with table scripts, with the parser that reads them.
const ArqueroBlock = lazy(() => import('./ArqueroBlock'));

const ExerciseBlock = lazy(() => import('./ExerciseBlock').then((m) => ({ default: m.ExerciseBlock })));

const GeometryBlock = lazy(() => import('./GeometryBlock').then((m) => ({ default: m.GeometryBlock })));

const DemoAudio = lazy(() => import('./DemoAudio'));

const DemoCanvas = lazy(() => import('./DemoCanvas'));

const Exploration = lazy(() => import('./Exploration'));
// Loaded only for lessons with statistics blocks.
const StatisticsBlock = lazy(() => import('./StatisticsBlock'));

type LessonContentProps = {
  content: string;
  /** The built-in lesson whose charts and tables the content may use. */
  figuresKey: string;
  /** The lesson's `tables` functions. */
  tables?: unknown;
  lessonId: string;
  sectionId: string;
  theme: 'light' | 'dark';
  layoutKey: string;
};

/** Mount with a key per lesson and section: the DOM below is owned here, not by React. */
export function LessonContent({ content, figuresKey, tables, ...context }: LessonContentProps) {
  const prepared = useMemo(() => prepareSection(content, figuresKey, tables), [content, figuresKey, tables]);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [hosts, setHosts] = useState<Element[]>([]);

  useLayoutEffect(() => {
    const container = containerRef.current!;
    container.replaceChildren(prepared.fragment.cloneNode(true));
    prepareVideos(container);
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
                <SlotView slot={slot} index={index} figuresKey={figuresKey} {...context} />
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
  figuresKey,
}: { slot: Slot; index: number } & Omit<LessonContentProps, 'content'>) {
  if (slot.kind === 'mermaid') {
    const id = `mermaid-${lessonId}-${sectionId}-${index}`;
    return <MermaidBlock lessonId={lessonId} sectionId={sectionId} theme={theme} source={{ sourceId: id, diagramId: id, source: slot.source }} />;
  }
  if (slot.kind === 'explore') {
    return <Exploration attributes={slot.attributes} sourceId={`explore-${lessonId}-${sectionId}-${index}`} lessonId={lessonId} sectionId={sectionId} theme={theme} layoutKey={layoutKey} />;
  }
  if (slot.kind === 'statistics') {
    return <StatisticsBlock config={slot.config} sourceId={`statistics-${lessonId}-${sectionId}-${index}`} lessonId={lessonId} sectionId={sectionId} theme={theme} layoutKey={layoutKey} />;
  }
  if (slot.kind === 'demo-audio') return <DemoAudio />;
  if (slot.kind === 'demo-canvas') return <DemoCanvas theme={theme} />;
  if (slot.kind === 'figure') {
    return <FigureBlock figuresKey={figuresKey} figure={slot.figure} name={slot.name} lessonId={lessonId} sectionId={sectionId} theme={theme} layoutKey={layoutKey} />;
  }
  if (slot.kind === 'arquero') return <ArqueroBlock {...slot} />;
  if (slot.kind === 'board') {
    return <GeometryBlock {...slot} sourceId={`board-${lessonId}-${sectionId}-${index}`} lessonId={lessonId} sectionId={sectionId} theme={theme} />;
  }
  if (slot.kind === 'exercise') {
    return <ExerciseBlock exercise={slot.exercise} sourceId={`exercise-${lessonId}-${sectionId}-${index}`} lessonId={lessonId} sectionId={sectionId} />;
  }
  return (
    <p className="unsupported-block" role="note">
      {slot.label} is not available in this version yet.
    </p>
  );
}

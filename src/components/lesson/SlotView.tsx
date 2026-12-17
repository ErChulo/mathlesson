// The block that draws one slot of a section.
import type { LessonContentProps } from './LessonContent';
import { preloadable } from './preloadable';
import type { Slot } from './prepareSection';

// Loaded when a section needs them.
const MermaidBlock = preloadable(() => import('../renderers/MermaidBlock').then((m) => m.MermaidBlock));
const FigureBlock = preloadable(() => import('./FigureBlock').then((m) => m.default));
// Loaded only for lessons with table scripts, with the parser that reads them.
const ArqueroBlock = preloadable(() => import('./ArqueroBlock').then((m) => m.default));
const ScriptPlotBlock = preloadable(() => import('./ScriptPlotBlock').then((m) => m.default));
const ExerciseBlock = preloadable(() => import('./ExerciseBlock').then((m) => m.ExerciseBlock));
const GeometryBlock = preloadable(() => import('./GeometryBlock').then((m) => m.GeometryBlock));
const DemoAudio = preloadable(() => import('./DemoAudio').then((m) => m.default));
const DemoCanvas = preloadable(() => import('./DemoCanvas').then((m) => m.default));
const Exploration = preloadable(() => import('./Exploration').then((m) => m.default));
// Loaded only for lessons with statistics blocks.
const StatisticsBlock = preloadable(() => import('./StatisticsBlock').then((m) => m.default));

/** The code of each kind of block, to fetch before it is needed. */
export const blockLoaders: Partial<Record<Slot['kind'], () => Promise<unknown>>> = {
  mermaid: MermaidBlock.preload,
  figure: FigureBlock.preload,
  arquero: ArqueroBlock.preload,
  'script-plot': ScriptPlotBlock.preload,
  exercise: ExerciseBlock.preload,
  board: GeometryBlock.preload,
  'demo-audio': DemoAudio.preload,
  'demo-canvas': DemoCanvas.preload,
  explore: Exploration.preload,
  statistics: StatisticsBlock.preload,
};

export default function SlotView({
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
    return <Exploration attributes={slot.attributes} sourceId={`explore-${lessonId}-${sectionId}-${index}`} theme={theme} />;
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
  if (slot.kind === 'script-plot') {
    return <ScriptPlotBlock {...slot} sourceId={`plot-${lessonId}-${sectionId}-${index}`} theme={theme} />;
  }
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

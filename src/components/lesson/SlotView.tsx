// The block that draws one slot of a section.
import { lazy } from 'react';
import type { LessonContentProps } from './LessonContent';
import type { Slot } from './prepareSection';

// Loaded when a section needs them.
const MermaidBlock = lazy(() => import('../renderers/MermaidBlock').then((m) => ({ default: m.MermaidBlock })));
const FigureBlock = lazy(() => import('./FigureBlock'));
// Loaded only for lessons with table scripts, with the parser that reads them.
const ArqueroBlock = lazy(() => import('./ArqueroBlock'));
const ScriptPlotBlock = lazy(() => import('./ScriptPlotBlock'));

const ExerciseBlock = lazy(() => import('./ExerciseBlock').then((m) => ({ default: m.ExerciseBlock })));

const GeometryBlock = lazy(() => import('./GeometryBlock').then((m) => ({ default: m.GeometryBlock })));

const DemoAudio = lazy(() => import('./DemoAudio'));

const DemoCanvas = lazy(() => import('./DemoCanvas'));

const Exploration = lazy(() => import('./Exploration'));
// Loaded only for lessons with statistics blocks.
const StatisticsBlock = lazy(() => import('./StatisticsBlock'));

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
  if (slot.kind === 'script-plot') {
    return <ScriptPlotBlock {...slot} sourceId={`plot-${lessonId}-${sectionId}-${index}`} lessonId={lessonId} sectionId={sectionId} theme={theme} layoutKey={layoutKey} />;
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

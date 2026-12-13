import { lazy, Suspense } from 'react';
import type { AdvancedPanel } from '../../app/advancedPanels';
import type { EditorProps } from '../editor/LessonEditor';

const CalculatorPanel = lazy(() => import('../panels/CalculatorPanel'));
const StatisticsPanel = lazy(() => import('../panels/StatisticsPanel'));
const LessonEditor = lazy(() => import('../editor/LessonEditor'));
const PlannerPanel = lazy(() => import('../authoring/PlannerPanel'));
const GuidePanel = lazy(() => import('../authoring/GuidePanel'));

const summaries: Record<string, string> = {
  'print-export': 'Export and print pipelines are not migrated.',
};

type Props = { panel: AdvancedPanel } & EditorProps;

export default function AdvancedPanelCard({ panel, ...view }: Props) {
  if (panel.id === 'calculator') {
    return (
      <Suspense fallback={null}>
        <CalculatorPanel />
      </Suspense>
    );
  }
  if (panel.id === 'editor') {
    return (
      <Suspense fallback={null}>
        <LessonEditor {...view} />
      </Suspense>
    );
  }
  if (panel.id === 'planner') {
    return (
      <Suspense fallback={null}>
        <PlannerPanel lesson={view.lesson} figuresKey={view.figuresKey} />
      </Suspense>
    );
  }
  if (panel.id === 'guide') {
    return (
      <Suspense fallback={null}>
        <GuidePanel />
      </Suspense>
    );
  }
  if (panel.id === 'statistics') {
    return (
      <Suspense fallback={null}>
        <StatisticsPanel theme={view.theme} layoutKey={view.layoutKey} />
      </Suspense>
    );
  }
  return (
    <>
      <p className="panel-eyebrow">Not available yet</p>
      <h1>{panel.label}</h1>
      <p>{summaries[panel.id]}</p>
    </>
  );
}

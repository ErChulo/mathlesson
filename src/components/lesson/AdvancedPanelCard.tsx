import { lazy, Suspense } from 'react';
import type { AdvancedPanel } from '../../app/advancedPanels';
import type { EditorProps } from '../editor/LessonEditor';
import { PanelLinks } from './PanelLinks';

const CalculatorPanel = lazy(() => import('../panels/CalculatorPanel'));
const StatisticsPanel = lazy(() => import('../panels/StatisticsPanel'));
const LessonEditor = lazy(() => import('../editor/LessonEditor'));
const PlannerPanel = lazy(() => import('../authoring/PlannerPanel'));
const GuidePanel = lazy(() => import('../authoring/GuidePanel'));
const DevAssetsPanel = lazy(() => import('../authoring/DevAssetsPanel'));
const StressPanel = lazy(() => import('../authoring/StressPanel'));
const PrintPanel = lazy(() => import('../print/PrintPanel'));

type Props = { panel: AdvancedPanel; onOpen: (panelId: string) => void; printAsked?: boolean; onPrintShown?: () => void } & EditorProps;

export default function AdvancedPanelCard({ onOpen, ...props }: Props) {
  return (
    <>
      <Panel {...props} />
      <PanelLinks panel={props.panel.id} onOpen={onOpen} />
    </>
  );
}

function Panel({ panel, ...view }: Omit<Props, 'onOpen'>) {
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
  if (panel.id === 'dev-assets' || panel.id === 'stress') {
    return (
      <Suspense fallback={null}>
        {panel.id === 'stress' ? <StressPanel lessonKey={view.lessonKey} /> : <DevAssetsPanel />}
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
    <Suspense fallback={null}>
      <PrintPanel {...view} />
    </Suspense>
  );
}

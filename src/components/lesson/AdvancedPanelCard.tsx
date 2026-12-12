import { lazy, Suspense } from 'react';
import type { AdvancedPanel } from '../../app/advancedPanels';

const CalculatorPanel = lazy(() => import('../panels/CalculatorPanel'));
const StatisticsPanel = lazy(() => import('../panels/StatisticsPanel'));

const summaries: Record<string, string> = {
  'author-workspace': 'Authoring tools are not migrated.',
  'print-export': 'Export and print pipelines are not migrated.',
};

type Props = { panel: AdvancedPanel; theme: 'light' | 'dark'; layoutKey: string };

export default function AdvancedPanelCard({ panel, ...view }: Props) {
  if (panel.id === 'calculator') {
    return (
      <Suspense fallback={null}>
        <CalculatorPanel />
      </Suspense>
    );
  }
  if (panel.id === 'statistics') {
    return (
      <Suspense fallback={null}>
        <StatisticsPanel {...view} />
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

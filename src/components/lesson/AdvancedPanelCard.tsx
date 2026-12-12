import { lazy, Suspense } from 'react';
import type { AdvancedPanel } from '../../app/advancedPanels';

const CalculatorPanel = lazy(() => import('../panels/CalculatorPanel'));

const summaries: Record<string, string> = {
  statistics: 'Statistics widgets are not migrated.',
  'author-workspace': 'Authoring tools are not migrated.',
  'print-export': 'Export and print pipelines are not migrated.',
};

export default function AdvancedPanelCard({ panel }: { panel: AdvancedPanel }) {
  if (panel.id === 'calculator') {
    return (
      <Suspense fallback={null}>
        <CalculatorPanel />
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

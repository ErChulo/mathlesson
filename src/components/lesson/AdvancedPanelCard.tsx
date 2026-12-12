import type { AdvancedPanel } from '../../app/advancedPanels';

const summaries: Record<string, string> = {
  calculator: 'Calculator engines and insertion targets are not migrated.',
  statistics: 'Statistics widgets are not migrated.',
  'author-workspace': 'Authoring tools are not migrated.',
  'print-export': 'Export and print pipelines are not migrated.',
};

export default function AdvancedPanelCard({ panel }: { panel: AdvancedPanel }) {
  return (
    <>
      <p className="panel-eyebrow">Not available yet</p>
      <h1>{panel.label}</h1>
      <p>{summaries[panel.id]}</p>
    </>
  );
}

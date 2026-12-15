import { advancedPanels } from '../../app/advancedPanels';

const LINKS: Record<string, string[]> = {
  editor: ['planner', 'print-export', 'guide'],
  planner: ['editor', 'print-export'],
  guide: ['editor'],
  'dev-assets': ['guide'],
  'print-export': ['editor', 'planner', 'guide'],
};

export function PanelLinks({ panel, onOpen }: { panel: string; onOpen: (panel: string) => void }) {
  const links = LINKS[panel] ?? [];
  return links.length ? (
    <div className="tool-actions panel-links">
      {links.map((id) => (
        <button data-tip="open-panel" key={id} type="button" onClick={() => onOpen(id)}>
          {`Open ${advancedPanels.find((one) => one.id === id)!.label}`}
        </button>
      ))}
    </div>
  ) : null;
}

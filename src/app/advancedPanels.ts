// Destinations for features that are not migrated yet. What each one says is in AdvancedPanelCard,
// which loads when one is opened.
export type AdvancedPanel = { id: string; label: string };

export const advancedPanels: AdvancedPanel[] = [
  { id: 'calculator', label: 'Calculator' },
  { id: 'statistics', label: 'Statistics' },
  { id: 'author-workspace', label: 'Author Workspace' },
  { id: 'print-export', label: 'Print and Exports' },
];

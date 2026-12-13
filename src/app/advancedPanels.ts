// The tools under "Advanced panels". AdvancedPanelCard loads each one when it is opened.
export type AdvancedPanel = { id: string; label: string };

export const advancedPanels: AdvancedPanel[] = [
  { id: 'calculator', label: 'Calculator' },
  { id: 'statistics', label: 'Statistics' },
  { id: 'editor', label: 'Lesson editor' },
  { id: 'planner', label: 'Lesson planner' },
  { id: 'guide', label: 'Authoring guide' },
  { id: 'print-export', label: 'Print and Exports' },
  { id: 'dev-assets', label: 'Development assets' },
  { id: 'stress', label: 'Stress test log' },
];

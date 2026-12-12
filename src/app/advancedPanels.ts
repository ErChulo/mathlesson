// Destinations for features that are not migrated yet.
export type AdvancedPanel = {
  id: string;
  label: string;
  status: string;
  summary: string;
};

export const advancedPanels: AdvancedPanel[] = [
  { id: 'calculator', label: 'Calculator', status: 'Not available yet', summary: 'Calculator engines and insertion targets are not migrated.' },
  { id: 'statistics', label: 'Statistics', status: 'Not available yet', summary: 'Statistics widgets are not migrated.' },
  { id: 'author-workspace', label: 'Author Workspace', status: 'Not available yet', summary: 'Authoring tools are not migrated.' },
  { id: 'print-export', label: 'Print and Exports', status: 'Not available yet', summary: 'Export and print pipelines are not migrated.' },
];

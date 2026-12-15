export const PRESETS = {
  portrait: { label: 'Portrait', page: 'size: A4 portrait; margin: 0.8in 0.7in 0.85in' },
  landscape: { label: 'Landscape', page: 'size: A4 landscape; margin: 0.65in 0.6in 0.7in' },
  compact: { label: 'Compact', page: 'size: A4 portrait; margin: 0.58in 0.52in 0.64in' },
};
export type Preset = keyof typeof PRESETS;

// The page chosen in the print panel also applies to Ctrl+P, until the app is reloaded.
let chosen: Preset = 'portrait';
export const chosenPreset = () => chosen;
export const choosePreset = (preset: Preset) => {
  chosen = preset;
};

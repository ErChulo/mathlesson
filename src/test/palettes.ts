import type { RendererPalette } from '../renderers/core/types';

/** Explicit palettes for adapter tests: distinct values prove the adapter passes them through. */
export const testPaletteA: RendererPalette = {
  text: '#010203',
  muted: '#040506',
  border: '#070809',
  surface: '#0a0b0c',
  fontFamily: 'TestFontA, sans-serif',
};

export const testPaletteB: RendererPalette = {
  text: '#a1a2a3',
  muted: '#a4a5a6',
  border: '#a7a8a9',
  surface: '#aaabac',
  fontFamily: 'TestFontB, serif',
};

/** The token values from src/styles/tokens.css, written out so a token change is a visible test change. */
export const tokenPalettes = {
  dark: { text: '#e6edf3', muted: '#9ca3af', border: '#303846' },
  light: { text: '#111827', muted: '#5b6472', border: '#cfd9e8' },
} as const;

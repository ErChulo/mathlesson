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
  dark: { text: '#e3e7f1', muted: '#a9b3c8', border: '#3f4a66' },
  light: { text: '#141c33', muted: '#38455e', border: '#8d9bab' },
} as const;

import type { RendererPalette } from '../renderers/core/types';

/** The design tokens a renderer needs (src/styles/tokens.css is their only source). */
const paletteTokens = {
  text: '--color-text',
  muted: '--color-text-muted',
  border: '--color-border',
  surface: '--color-surface',
  fontFamily: '--font-family-sans',
} as const satisfies Record<keyof RendererPalette, string>;

/**
 * Reads the active theme's tokens from <html>, where tokens.css defines them. Renderers get
 * these values instead of keeping their own copy. A missing token throws: rendering with an
 * empty color would hide the bug.
 */
export function readRendererPalette(root: HTMLElement = document.documentElement): RendererPalette {
  const style = getComputedStyle(root);
  const palette = {} as RendererPalette;
  for (const [key, token] of Object.entries(paletteTokens) as Array<[keyof RendererPalette, string]>) {
    const value = style.getPropertyValue(token).trim();
    if (!value) throw new Error(`Design token ${token} is not defined. Is src/styles/tokens.css loaded?`);
    palette[key] = value;
  }
  return palette;
}

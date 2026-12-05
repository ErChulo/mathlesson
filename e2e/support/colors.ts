import type { Page } from '@playwright/test';

/** '#rrggbb' -> 'rgb(r, g, b)', the form getComputedStyle and Plotly use. */
export function hexToRgb(hex: string): string {
  const value = hex.trim().replace('#', '');
  const [r, g, b] = [0, 2, 4].map((index) => parseInt(value.slice(index, index + 2), 16));
  return `rgb(${r}, ${g}, ${b})`;
}

/** Reads a design token from the page's <html>, as the renderers do (src/design/tokens.ts). */
export function readToken(page: Page, name: string): Promise<string> {
  return page.evaluate((token) => getComputedStyle(document.documentElement).getPropertyValue(token).trim(), name);
}

import { afterEach, describe, expect, it } from 'vitest';
import { tokenPalettes } from '../test/palettes';
import { readRendererPalette } from './tokens';

afterEach(() => {
  document.documentElement.removeAttribute('data-theme');
});

describe('readRendererPalette', () => {
  it('reads the dark tokens by default and the light tokens under data-theme="light"', () => {
    expect(readRendererPalette()).toMatchObject(tokenPalettes.dark);

    document.documentElement.dataset.theme = 'light';
    expect(readRendererPalette()).toMatchObject(tokenPalettes.light);
  });

  it('returns the shared font family', () => {
    expect(readRendererPalette().fontFamily).toContain('system-ui');
  });

  it('fails loudly when the tokens are missing, instead of rendering with no color', () => {
    const tokens = document.head.querySelector('style[data-test-tokens]');
    expect(tokens).not.toBeNull();
    tokens!.remove();
    try {
      expect(() => readRendererPalette()).toThrow(/--color-text/);
    } finally {
      document.head.append(tokens!);
    }
  });
});

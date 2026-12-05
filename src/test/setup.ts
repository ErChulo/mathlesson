import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';
import tokens from '../styles/tokens.css?raw';
import { ensureWebStorage } from './storage';

// Node >= 25 shadows jsdom's Web Storage with its own (undefined) globals.
ensureWebStorage(window, [globalThis]);

afterEach(() => {
  cleanup();
});

// The design tokens, as the browser loads them (src/styles/app.css imports tokens.css).
// Renderer blocks read them from <html> through src/design/tokens.ts.
const tokenStyle = document.createElement('style');
tokenStyle.dataset.testTokens = '';
tokenStyle.textContent = tokens;
document.head.append(tokenStyle);

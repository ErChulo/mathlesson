import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';
import { ensureWebStorage } from './storage';

// Node >= 25 shadows jsdom's Web Storage with its own (undefined) globals.
ensureWebStorage(window, [globalThis]);

afterEach(() => {
  cleanup();
});

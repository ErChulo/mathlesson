import { vi } from 'vitest';
import '@testing-library/jest-dom/vitest';
import { cleanup, configure } from '@testing-library/react';
import { afterEach } from 'vitest';
import tokens from '../styles/tokens.css?raw';
import { ensureWebStorage } from './storage';

// Node >= 25 shadows jsdom's Web Storage with its own (undefined) globals.
ensureWebStorage(window, [globalThis]);

// Lazy chunks under coverage instrumentation can take longer than the default one second to appear.
configure({ asyncUtilTimeout: 10_000 });

afterEach(() => {
  cleanup();
});

// The design tokens, as the browser loads them (src/styles/app.css imports tokens.css).
// Renderer blocks read them from <html> through src/design/tokens.ts.
const tokenStyle = document.createElement('style');
tokenStyle.dataset.testTokens = '';
tokenStyle.textContent = tokens;
document.head.append(tokenStyle);

// jsdom cannot run MathLive; the adapter gets a stand-in (src/test/fakeMathLive.ts).
vi.mock('../renderers/mathlive/mathliveRuntime', async () => ({ runtime: (await import('./fakeMathLive')).createFakeMathLive().runtime }));

// Real boards are covered by the browser tests; jsdom has no layout to draw them in.
vi.mock('../renderers/jsxgraph/jsxgraphRuntime', () => ({
  runtime: { initBoard: () => ({ create: () => ({}), resizeContainer() {}, suspendUpdate() {}, unsuspendUpdate() {} }), freeBoard() {} },
}));

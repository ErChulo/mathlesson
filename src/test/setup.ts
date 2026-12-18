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

// jsdom has none, and Plotly's map traces ask for one as the library loads.
window.URL.createObjectURL ??= () => 'blob:none';

// The full Plotly never finishes loading its renderers in jsdom. The browser tests draw with the real one.
vi.mock('../renderers/plotly/library', () => {
  const done = async () => undefined;
  const fake = { newPlot: done, react: done, relayout: done, purge: () => undefined, Plots: { resize: () => undefined } };
  return { plotlyLibrary: async () => ((window as unknown as { Plotly: unknown }).Plotly = fake) };
});

// jsdom cannot lay out CodeMirror: tests type into the textarea it starts from.
// src/components/editor/CodeArea.test.tsx runs the real one.
// The stand-in leaves the textarea as it is: typing and reading go through it.
vi.mock('../components/editor/codeMirrorRuntime', () => ({
  CodeMirror: {
    fromTextArea: (field: HTMLTextAreaElement) => ({
      getValue: () => field.value,
      setValue: () => undefined,
      getCursor: () => null,
      setCursor: () => undefined,
      getInputField: () => field,
      on: () => undefined,
      toTextArea: () => undefined,
    }),
  },
}));

// jsdom measures no text, and an editor that did start would ask on a timer after its test ended.
const noBox = () => ({ top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0, x: 0, y: 0, toJSON: () => ({}) }) as DOMRect;
Range.prototype.getBoundingClientRect ??= noBox;
Range.prototype.getClientRects ??= () => Object.assign([noBox()], { item: noBox }) as unknown as DOMRectList;

// jsdom has the CSSStyleSheet constructor but not replaceSync, which the IAN components call as they
// load (ADR-0039). The stylesheet's rules are not under test in jsdom; the browser tests draw them.
if (typeof CSSStyleSheet !== 'undefined' && !('replaceSync' in CSSStyleSheet.prototype)) {
  Object.defineProperty(CSSStyleSheet.prototype, 'replaceSync', { value() {}, configurable: true });
}

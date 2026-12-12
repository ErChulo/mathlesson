// Loaded only through import() from mathliveAdapter.ts (gate G6). The fonts are KaTeX's, under the
// same family names, so they come with its stylesheet and are not shipped twice (ADR-0020).
import 'katex/dist/katex.min.css';
import { MathfieldElement } from 'mathlive';
import type { MathFieldElement, MathLiveRuntime } from './mathliveAdapter';

MathfieldElement.fontsDirectory = null;
MathfieldElement.soundsDirectory = null;

type VirtualKeyboard = EventTarget & { show(): void; hide(): void; boundingRect: DOMRect };
const keyboard = () => (window as unknown as { mathVirtualKeyboard: VirtualKeyboard }).mathVirtualKeyboard;

// Room below the page while the keyboard is up, so it does not cover the Check button.
keyboard().addEventListener('geometrychange', () => {
  document.documentElement.style.setProperty('--keyboard-inset', `${keyboard().boundingRect.height}px`);
});

export const runtime: MathLiveRuntime = {
  createField: () => new MathfieldElement() as unknown as MathFieldElement,
  keyboard: { show: () => keyboard().show(), hide: () => keyboard().hide() },
};

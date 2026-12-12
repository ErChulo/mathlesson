// Loaded only through import() from mathliveAdapter.ts (gate G6). The fonts are KaTeX's, under the
// same family names, so they come with its stylesheet and are not shipped twice (ADR-0020).
import 'katex/dist/katex.min.css';
import { MathfieldElement } from 'mathlive';
import { createKeyboardFit } from './keyboardFit';
import { keyboardLayouts } from './keyboardLayouts';
import type { MathFieldElement, MathLiveRuntime } from './mathliveAdapter';

MathfieldElement.fontsDirectory = null;
MathfieldElement.soundsDirectory = null;

type VirtualKeyboard = EventTarget & { show(): void; hide(): void; boundingRect: DOMRect; layouts: unknown };
const keyboard = () => (window as unknown as { mathVirtualKeyboard: VirtualKeyboard }).mathVirtualKeyboard;

keyboard().layouts = keyboardLayouts;

const fit = createKeyboardFit();
keyboard().addEventListener('geometrychange', () => fit(keyboard().boundingRect.height));

export const runtime: MathLiveRuntime = {
  createField: () => new MathfieldElement() as unknown as MathFieldElement,
  keyboard: { show: () => keyboard().show(), hide: () => keyboard().hide() },
};

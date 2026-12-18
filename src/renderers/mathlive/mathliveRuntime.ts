// Loaded only through import() from mathliveAdapter.ts (gate G6). The fonts are KaTeX's, under the
// same family names, so they come with its stylesheet and are not shipped twice (ADR-0020).
import 'katex/dist/katex.min.css';
import { MathfieldElement } from 'mathlive';
import { createKeyboardFit } from './keyboardFit';
import { actuarialLayouts, keyboardLayouts } from './keyboardLayouts';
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
  keyboard: {
    // The layouts belong to the one keyboard all fields share, so a press in a field sets them first (ADR-0040).
    show: (notation) => {
      keyboard().layouts = notation === 'ian' ? [...actuarialLayouts, ...keyboardLayouts] : keyboardLayouts;
      keyboard().show();
    },
    hide: () => keyboard().hide(),
  },
};

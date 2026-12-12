// jsdom cannot run MathLive (custom elements with layout). Tests use this stand-in for the runtime.
import { vi } from 'vitest';
import type { MathFieldElement, MathLiveRuntime } from '../renderers/mathlive/mathliveAdapter';

export function createFakeMathLive() {
  const keyboard = { show: vi.fn(), hide: vi.fn() };
  const runtime: MathLiveRuntime = {
    createField() {
      const input = document.createElement('input') as unknown as MathFieldElement;
      input.getValue = () => (input as unknown as HTMLInputElement).value;
      return input;
    },
    keyboard,
  };
  return { runtime, keyboard };
}

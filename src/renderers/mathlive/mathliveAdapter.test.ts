import { afterEach, describe, expect, it, vi } from 'vitest';
import { createFakeMathLive } from '../../test/fakeMathLive';
import { testPaletteA } from '../../test/palettes';
import type { AdapterDiagnostic, RendererContext } from '../core/types';
import { createMathLiveAdapter } from './mathliveAdapter';

const diagnostics: AdapterDiagnostic[] = [];
const context: RendererContext = {
  lessonId: 'l',
  sectionId: 's',
  blockId: 'b',
  rendererId: 'mathlive',
  phase: 'app',
  theme: 'light',
  reducedMotion: false,
  palette: testPaletteA,
  isMobile: true,
  isVisible: true,
  containerSize: { width: 300, height: 40 },
  reportDiagnostic: (diagnostic) => diagnostics.push(diagnostic),
  scheduleAfterVisible: (callback) => callback(),
};

const source = { sourceId: 'x', label: 'Your answer', kind: 'math' as const };

afterEach(() => {
  document.body.replaceChildren();
  diagnostics.length = 0;
});

async function mount(provider = createFakeMathLive()) {
  const adapter = createMathLiveAdapter(() => Promise.resolve(provider.runtime));
  const container = document.createElement('div');
  const outside = document.createElement('button');
  document.body.append(container, outside);
  const instance = await adapter.mount({ source, container, context });
  const field = container.firstElementChild as HTMLInputElement;
  return { adapter, container, outside, instance, field, keyboard: provider.keyboard };
}

const send = (element: Element, type: string) => element.dispatchEvent(new Event(type, { bubbles: true, composed: true }));
const down = (element: Element) => send(element, 'pointerdown');
/** A whole tap or click. */
const press = (element: Element) => {
  down(element);
  send(element, 'click');
};

describe('MathLive adapter', () => {
  it('falls back to a text field even when the page is gone by the time loading fails', async () => {
    const container = window.document.createElement('div');
    const adapter = createMathLiveAdapter(() => {
      vi.stubGlobal('document', undefined);
      return Promise.reject(new Error('gone'));
    });
    try {
      await adapter.mount({ source, container, context });
      expect(container.querySelector('input')).not.toBeNull();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('mounts a named field with the manual keyboard policy, and opens nothing', async () => {
    const { field, keyboard } = await mount();

    expect(field).toHaveAttribute('aria-label', 'Your answer');
    expect(field).toHaveAttribute('math-virtual-keyboard-policy', 'manual');
    expect(keyboard.show).not.toHaveBeenCalled();
  });

  it('ML-002 to ML-004: opens on a press in the field, stays open for its keys, closes on a press outside', async () => {
    const { field, outside, keyboard } = await mount();
    press(field);
    expect(keyboard.show).toHaveBeenCalledTimes(1);

    const keys = document.createElement('div');
    keys.className = 'ML__keyboard';
    document.body.append(keys);
    press(keys);
    expect(keyboard.hide).not.toHaveBeenCalled();

    press(outside);
    expect(keyboard.hide).toHaveBeenCalledTimes(1);
  });

  // Hiding it shrinks the page. Before the click lands, that moved the tap onto another button.
  it('keeps the keyboard until the click outside has landed, or the press is cancelled', async () => {
    const { field, outside, keyboard } = await mount();
    press(field);
    down(outside);
    expect(keyboard.hide).not.toHaveBeenCalled();
    send(outside, 'click');
    expect(keyboard.hide).toHaveBeenCalledTimes(1);

    press(field);
    down(outside);
    send(outside, 'pointercancel');
    expect(keyboard.hide).toHaveBeenCalledTimes(2);
  });

  it('leaves the keyboard up when the press is in another math field', async () => {
    const { field, keyboard } = await mount();
    press(field);
    const other = document.createElement('math-field');
    document.body.append(other);
    press(other);

    expect(keyboard.hide).not.toHaveBeenCalled();
  });

  it('does not hide a keyboard this field never opened', async () => {
    const { outside, keyboard } = await mount();
    press(outside);

    expect(keyboard.hide).not.toHaveBeenCalled();
  });

  it('reads the value, locks, and on unmount closes the keyboard and stops listening (ML-009)', async () => {
    const { adapter, container, outside, instance, field, keyboard } = await mount();
    field.value = ' x+1 ';
    expect(instance.values()).toEqual(['x+1']);
    instance.lock();
    expect(field.readOnly).toBe(true);

    press(field);
    adapter.unmount({ instance, container, context });
    expect(container.childElementCount).toBe(0);
    expect(keyboard.hide).toHaveBeenCalledTimes(1);
    press(outside);
    expect(keyboard.hide).toHaveBeenCalledTimes(1);
  });

  // Gate A3 (ADR-0040): a field for actuarial notation.
  describe('a field for actuarial notation', () => {
    async function mountNotation(notation?: 'ian') {
      const provider = createFakeMathLive();
      const adapter = createMathLiveAdapter(() => Promise.resolve(provider.runtime));
      const container = document.createElement('div');
      document.body.append(container);
      const instance = await adapter.mount({ source: { ...source, ...(notation ? { notation } : {}) }, container, context });
      const field = container.firstElementChild as HTMLInputElement & { getValue(format?: string): string };
      // MathLive's second form, ascii-math, drops the angle: A_(x:).
      field.getValue = (format) => (format === 'ascii-math' ? 'A_(x:)' : 'A_{x:\\overline{n|}}');
      return { instance, field, keyboard: provider.keyboard };
    }

    it('reports the LaTeX only: the other form is lossy for notation', async () => {
      expect((await mountNotation('ian')).instance.values()).toEqual(['A_{x:\\overline{n|}}']);
      expect((await mountNotation()).instance.values()).toEqual(['A_{x:\\overline{n|}}', 'A_(x:)']);
    });

    it('asks for the actuarial keyboard on a press in it, and for the usual one otherwise', async () => {
      const ian = await mountNotation('ian');
      press(ian.field);
      expect(ian.keyboard.show).toHaveBeenCalledWith('ian');

      const usual = await mountNotation();
      press(usual.field);
      expect(usual.keyboard.show).toHaveBeenCalledWith(undefined);
    });
  });

  it('falls back to a plain text input when MathLive cannot load, and says so', async () => {
    const adapter = createMathLiveAdapter(() => Promise.reject(new Error('no chunk')));
    const container = document.createElement('div');

    const instance = await adapter.mount({ source, container, context });

    const input = container.querySelector('input[type="text"]') as HTMLInputElement;
    expect(input).toHaveAccessibleName('Your answer');
    input.value = '2x';
    expect(instance.values()).toEqual(['2x']);
    expect(diagnostics.map((d) => d.code)).toEqual(['mathlive-load-error']);
  });

  it('uses a plain text input for a text answer without loading MathLive', async () => {
    let loads = 0;
    const adapter = createMathLiveAdapter(() => {
      loads += 1;
      return Promise.resolve(createFakeMathLive().runtime);
    });
    const container = document.createElement('div');

    await adapter.mount({ source: { ...source, kind: 'text' }, container, context });

    expect(container.querySelector('input[type="text"]')).not.toBeNull();
    expect(loads).toBe(0);
  });

  it('starts with a saved value and reports what is typed', async () => {
    const adapter = createMathLiveAdapter(() => Promise.resolve(createFakeMathLive().runtime));
    const container = document.createElement('div');
    const typed: string[] = [];

    await adapter.mount({ source: { ...source, value: 'x^2', onInput: (value) => typed.push(value) }, container, context });
    const field = container.firstElementChild as HTMLInputElement;
    expect(field.value).toBe('x^2');
    field.value = 'x^3';
    field.dispatchEvent(new Event('input'));

    expect(typed).toEqual(['x^3']);
  });

  it('validates its source', () => {
    const adapter = createMathLiveAdapter(() => Promise.resolve(createFakeMathLive().runtime));

    expect(adapter.validate({ sourceId: 'x' }).ok).toBe(false);
    expect(adapter.validate(source).ok).toBe(true);
  });
});

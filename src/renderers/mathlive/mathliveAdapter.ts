// The answer field (MathLive), behind the adapter contract (ADR-0009). Keyboard behaviour follows
// v4.9.22: it opens only on a press in the field and closes on a press anywhere else.
import { createAdapterDiagnostic } from '../core/diagnostics';
import type { AdapterValidation, RendererAdapter, RendererContext } from '../core/types';

const MATHLIVE_ADAPTER_ID = 'mathlive' as const;

export type MathLiveSource = {
  sourceId: string;
  label: string;
  kind: 'math' | 'text';
  /** An answer in actuarial notation (ADR-0040): it gets its own keyboard tab, and only its LaTeX is read. */
  notation?: 'ian';
  /** A saved answer to start from (LaTeX for math). */
  value?: string;
  onInput?(value: string): void;
};

/** The part of a math-field element the adapter uses. */
export type MathFieldElement = HTMLElement & { getValue(format?: string): string; readOnly: boolean };

export type MathLiveRuntime = {
  createField(): MathFieldElement;
  keyboard: { show(notation?: 'ian'): void; hide(): void };
};

export type MathLiveInstance = {
  adapterId: 'mathlive';
  /** Every form of the answer the field can report; empty when nothing was entered. */
  values(): string[];
  lock(): void;
  dismiss(): void;
  destroy(): void;
};

const KEYBOARD = '.ML__keyboard, math-virtual-keyboard';

/** `owner` is the container's document: loading can end after the page that asked has gone. */
function textInput(source: MathLiveSource, owner: Document): HTMLInputElement {
  const input = owner.createElement('input');
  input.type = 'text';
  input.autocomplete = 'off';
  input.spellcheck = false;
  input.setAttribute('autocapitalize', 'none');
  input.setAttribute('aria-label', source.label);
  input.className = 'answer-input';
  return input;
}

function textInstance(input: HTMLInputElement): MathLiveInstance {
  return {
    adapterId: MATHLIVE_ADAPTER_ID,
    values: () => [input.value.trim()].filter(Boolean),
    lock: () => {
      input.readOnly = true;
    },
    dismiss: () => input.blur(),
    destroy: () => input.remove(),
  };
}

function mathInstance(field: MathFieldElement, runtime: MathLiveRuntime, notation?: 'ian'): MathLiveInstance {
  let opened = false;

  const dismiss = () => {
    if (!opened) return;
    opened = false;
    runtime.keyboard.hide();
    field.blur();
  };
  // A press outside closes the keyboard, but only once its click has landed: hiding the keyboard
  // shrinks the page, which would move another button under the pointer before the click.
  let leaving = false;
  const onPress = (event: Event) => {
    const path = event.composedPath();
    leaving = false;
    if (path.includes(field)) {
      opened = true;
      runtime.keyboard.show(notation);
      return;
    }
    const inside = (selector: string) => path.some((target) => target instanceof Element && target.matches(selector));
    // Another field takes the keyboard over.
    if (inside('math-field')) opened = false;
    else if (!inside(KEYBOARD)) leaving = true;
  };
  const onRelease = () => {
    if (!leaving) return;
    leaving = false;
    dismiss();
  };
  const onKey = (event: KeyboardEvent) => {
    if (event.key === 'Tab' || event.key === 'Escape') dismiss();
  };
  document.addEventListener('pointerdown', onPress, true);
  document.addEventListener('click', onRelease, true);
  document.addEventListener('pointercancel', onRelease, true);
  field.addEventListener('keydown', onKey);

  return {
    adapterId: MATHLIVE_ADAPTER_ID,
    // ascii-math writes A_{x:\overline{n|}} as A_(x:), so notation is read from the LaTeX alone.
    values: () =>
      [...new Set((notation ? [field.getValue('latex')] : [field.getValue('latex'), field.getValue('ascii-math')]).map((v) => (v ?? '').trim()).filter(Boolean))],
    lock: () => {
      field.readOnly = true;
    },
    dismiss,
    destroy: () => {
      dismiss();
      document.removeEventListener('pointerdown', onPress, true);
      document.removeEventListener('click', onRelease, true);
      document.removeEventListener('pointercancel', onRelease, true);
      field.removeEventListener('keydown', onKey);
      field.remove();
    },
  };
}

function validate(source: unknown): AdapterValidation<MathLiveSource> {
  const candidate = source as Partial<MathLiveSource> | null;
  if (candidate && typeof candidate.sourceId === 'string' && typeof candidate.label === 'string' && (candidate.kind === 'math' || candidate.kind === 'text')) {
    return { ok: true, source: candidate as MathLiveSource, diagnostics: [] };
  }
  const diagnostic = createAdapterDiagnostic({
    severity: 'error',
    rendererId: MATHLIVE_ADAPTER_ID,
    code: 'mathlive-invalid-source',
    message: 'An answer field needs a sourceId, a label and a kind.',
  });
  return { ok: false, fallbackSource: source, diagnostics: [diagnostic] };
}

export function createMathLiveAdapter(load: () => Promise<MathLiveRuntime>) {
  async function mount({ source, container, context }: { source: MathLiveSource; container: HTMLElement; context: RendererContext }) {
    const fallback = () => {
      const input = textInput(source, container.ownerDocument);
      container.replaceChildren(input);
      input.value = source.value ?? '';
      input.addEventListener('input', () => source.onInput?.(input.value));
      return textInstance(input);
    };
    if (source.kind === 'text') return fallback();

    let runtime: MathLiveRuntime;
    try {
      runtime = await load();
    } catch (cause) {
      context.reportDiagnostic(
        createAdapterDiagnostic({
          severity: 'warning',
          rendererId: MATHLIVE_ADAPTER_ID,
          code: 'mathlive-load-error',
          message: 'The math keyboard could not load. Type the answer as text.',
          cause,
        }),
      );
      return fallback();
    }
    const field = runtime.createField();
    field.setAttribute('math-virtual-keyboard-policy', 'manual');
    field.setAttribute('aria-label', source.label);
    field.className = 'answer-input';
    container.replaceChildren(field);
    // math-field takes its value once it is in the document.
    const editable = field as MathFieldElement & { value: string };
    if (source.value) editable.value = source.value;
    field.addEventListener('input', () => source.onInput?.(field.getValue('latex')));
    return mathInstance(field, runtime, source.notation);
  }

  return {
    id: MATHLIVE_ADAPTER_ID,
    displayName: 'MathLive',
    validate,
    mount,
    unmount({ instance }: { instance: MathLiveInstance; container: HTMLElement; context: RendererContext }) {
      instance.destroy();
    },
  } satisfies RendererAdapter<MathLiveSource, MathLiveInstance>;
}

export const mathliveAdapter = createMathLiveAdapter(async () => (await import('./mathliveRuntime')).runtime);

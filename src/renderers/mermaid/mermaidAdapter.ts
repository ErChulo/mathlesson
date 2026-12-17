import { sanitizeSvgMarkup } from '../../security/sanitizeSvg';
import { createAdapterDiagnostic, getSourceExcerpt } from '../core/diagnostics';
import type { AdapterDiagnostic, AdapterValidation, ExportTarget, RendererAdapter, RendererContext, RendererPalette } from '../core/types';

const MERMAID_ADAPTER_ID = 'mermaid' as const;
const MERMAID_SAFE_FALLBACK = 'Mermaid diagram could not be rendered.';
const mermaidDiagramPattern = /^(flowchart|graph|sequenceDiagram|stateDiagram-v2|stateDiagram|classDiagram|erDiagram|journey|gantt|pie|mindmap|timeline|gitGraph|quadrantChart)\b/i;

export type MermaidTheme = 'dark' | 'light';

export type MermaidSource = {
  source: string;
  diagramId: string;
  sourceId: string;
  theme: MermaidTheme;
};

export type MermaidInstance = {
  adapterId: 'mermaid';
  source: MermaidSource;
  sourceKey: string;
  renderedSvg: string;
};

export type MermaidRenderResult = {
  svg: string;
  /** Returned by Mermaid for click callbacks. Deliberately never called (audit S2). */
  bindFunctions?: (element: Element) => void;
};

export type MermaidRenderer = {
  initialize(config: Record<string, unknown>): void;
  render(id: string, source: string): Promise<MermaidRenderResult> | MermaidRenderResult;
};

export type MermaidRendererProvider = MermaidRenderer | (() => Promise<MermaidRenderer> | MermaidRenderer);

const mountedInstances = new WeakMap<HTMLElement, MermaidInstance>();

function isMermaidSource(value: unknown): value is MermaidSource {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<MermaidSource>;
  return (
    typeof candidate.source === 'string' &&
    typeof candidate.diagramId === 'string' &&
    typeof candidate.sourceId === 'string' &&
    (candidate.theme === 'dark' || candidate.theme === 'light')
  );
}

export function getMermaidSourceKey(source: MermaidSource): string {
  return JSON.stringify({ diagramId: source.diagramId, source: source.source, sourceId: source.sourceId, theme: source.theme });
}

/**
 * Font and text colors come from the design tokens (src/styles/tokens.css). Mermaid measures
 * label text with `fontFamily` and renders it with the same value (U2). Both keys are in
 * `secure`, so a diagram's %%{init}%% cannot change one without the other.
 */
export function createMermaidConfig(theme: MermaidTheme, palette: RendererPalette): Record<string, unknown> {
  return {
    startOnLoad: false,
    theme: theme === 'light' ? 'base' : 'dark',
    darkMode: theme === 'dark',
    fontFamily: palette.fontFamily,
    themeVariables: {
      fontFamily: palette.fontFamily,
      textColor: palette.text,
      primaryTextColor: palette.text,
      lineColor: palette.muted,
    },
    securityLevel: 'strict',
    htmlLabels: false,
    // Keys a diagram's own %%{init}%% directive must not override.
    secure: ['secure', 'securityLevel', 'startOnLoad', 'maxTextSize', 'maxEdges', 'suppressErrorRendering', 'htmlLabels', 'themeCSS', 'themeVariables', 'fontFamily', 'dompurifyConfig'],
    flowchart: { curve: 'basis', htmlLabels: false, useMaxWidth: true },
    sequence: { mirrorActors: false, useMaxWidth: true },
  };
}

function createMermaidDiagnostic(
  severity: AdapterDiagnostic['severity'],
  code: string,
  message: string,
  source: unknown,
  cause?: unknown,
): AdapterDiagnostic {
  return createAdapterDiagnostic({
    severity,
    rendererId: MERMAID_ADAPTER_ID,
    code,
    message,
    sourceExcerpt: typeof source === 'string' ? getSourceExcerpt(source) : undefined,
    cause,
  });
}

function validateMermaid(source: unknown): AdapterValidation<MermaidSource> {
  if (!isMermaidSource(source)) {
    return {
      ok: false,
      fallbackSource: source,
      diagnostics: [
        createMermaidDiagnostic(
          'error',
          'mermaid-invalid-source',
          'Mermaid source must include source, diagramId, sourceId, and theme.',
          source,
        ),
      ],
    };
  }

  const trimmedSource = source.source.trim();
  if (!trimmedSource) {
    return {
      ok: false,
      fallbackSource: source,
      diagnostics: [createMermaidDiagnostic('error', 'mermaid-empty-source', 'Mermaid source cannot be empty.', source.source)],
    };
  }

  if (!mermaidDiagramPattern.test(trimmedSource)) {
    return {
      ok: false,
      fallbackSource: source,
      diagnostics: [
        createMermaidDiagnostic('error', 'mermaid-unknown-diagram', 'Mermaid source must start with a known diagram type.', source.source),
      ],
    };
  }

  return { ok: true, source: { ...source, source: trimmedSource }, diagnostics: [] };
}

function isMermaidRenderer(renderer: MermaidRendererProvider): renderer is MermaidRenderer {
  return typeof renderer === 'object' && renderer !== null && 'render' in renderer;
}

async function resolveMermaidRenderer(renderer: MermaidRendererProvider): Promise<MermaidRenderer> {
  return isMermaidRenderer(renderer) ? renderer : renderer();
}

export function createMermaidAdapter(
  rendererProvider: MermaidRendererProvider,
): RendererAdapter<MermaidSource, MermaidInstance, MermaidSource> & { prerender(source: MermaidSource, palette: RendererPalette): Promise<void> } {
  // Sanitized drawings by source, so that one made before can be shown without waiting.
  const drawn = new Map<string, string>();

  // Mermaid's settings are global, so one drawing at a time. And one drawing per source: Mermaid
  // removes any element that has the id it is drawing, which would empty a diagram already shown.
  let queue: Promise<unknown> = Promise.resolve();
  const pending = new Map<string, Promise<string>>();

  function draw(source: MermaidSource, palette: RendererPalette): Promise<string> {
    const key = getMermaidSourceKey(source);
    const running = pending.get(key);
    if (running) return running;
    const next = queue.then(() => drawNow(source, palette));
    queue = next.catch(() => undefined);
    pending.set(key, next);
    void queue.then(() => pending.delete(key));
    return next;
  }

  async function drawNow(source: MermaidSource, palette: RendererPalette): Promise<string> {
    const renderer = await resolveMermaidRenderer(rendererProvider);
    renderer.initialize(createMermaidConfig(source.theme, palette));
    const result = await renderer.render(source.diagramId, source.source);
    const svg = sanitizeSvgMarkup(result.svg || '', { allowStyleElement: true });
    drawn.set(getMermaidSourceKey(source), svg);
    return svg;
  }

  function show(source: MermaidSource, container: HTMLElement, renderedSvg: string): MermaidInstance {
    container.innerHTML = renderedSvg;
    container.dataset.rendererAdapter = MERMAID_ADAPTER_ID;
    container.dataset.rendererSourceId = source.sourceId;
    const instance: MermaidInstance = { adapterId: MERMAID_ADAPTER_ID, source, sourceKey: getMermaidSourceKey(source), renderedSvg };
    mountedInstances.set(container, instance);
    return instance;
  }

  function mountMermaid(input: { source: MermaidSource; container: HTMLElement; context: RendererContext }): MermaidInstance | Promise<MermaidInstance> {
    const key = getMermaidSourceKey(input.source);
    const ready = drawn.get(key);
    // What the container already shows is left as it is.
    if (ready === undefined || mountedInstances.get(input.container)?.sourceKey === key) return mountNewMermaid(input);
    return show(input.source, input.container, ready);
  }

  async function mountNewMermaid({
    source,
    container,
    context,
  }: {
    source: MermaidSource;
    container: HTMLElement;
    context: RendererContext;
  }): Promise<MermaidInstance> {
    const sourceKey = getMermaidSourceKey(source);
    const existing = mountedInstances.get(container);
    if (existing?.sourceKey === sourceKey) {
      context.reportDiagnostic(
        createAdapterDiagnostic({
          severity: 'info',
          rendererId: MERMAID_ADAPTER_ID,
          code: 'mermaid-duplicate-mount-skipped',
          message: 'Mermaid mount skipped because this source is already rendered in the container.',
          lessonId: context.lessonId,
          sectionId: context.sectionId,
          blockId: context.blockId,
          sourceExcerpt: getSourceExcerpt(source.source),
        }),
      );
      return existing;
    }

    if (!context.isVisible) {
      context.reportDiagnostic(
        createAdapterDiagnostic({
          severity: 'warning',
          rendererId: MERMAID_ADAPTER_ID,
          code: 'mermaid-hidden-container',
          message: 'Mermaid container is hidden; rendering should be scheduled after it becomes visible.',
          lessonId: context.lessonId,
          sectionId: context.sectionId,
          blockId: context.blockId,
          sourceExcerpt: getSourceExcerpt(source.source),
        }),
      );
    }

    try {
      return show(source, container, await draw(source, context.palette));
    } catch (error) {
      context.reportDiagnostic(
        createMermaidDiagnostic('error', 'mermaid-render-error', 'Mermaid could not render this source.', source.source, error),
      );
      container.textContent = MERMAID_SAFE_FALLBACK;
      container.dataset.rendererAdapter = MERMAID_ADAPTER_ID;
      container.dataset.rendererSourceId = source.sourceId;
      throw error;
    }
  }

  async function updateMermaid({
    source,
    instance,
    container,
    context,
  }: {
    source: MermaidSource;
    instance: MermaidInstance;
    container: HTMLElement;
    context: RendererContext;
  }): Promise<MermaidInstance> {
    if (instance.sourceKey === getMermaidSourceKey(source)) return instance;
    unmountMermaid({ instance, container, context });
    return mountMermaid({ source, container, context });
  }

  async function prerender(source: MermaidSource, palette: RendererPalette): Promise<void> {
    if (!drawn.has(getMermaidSourceKey(source))) await draw(source, palette);
  }

  function exportMermaid({
    source,
    target,
  }: {
    source: MermaidSource;
    instance: MermaidInstance | null;
    target: ExportTarget;
    context: RendererContext;
  }) {
    if (target.kind === 'json') return source;
    return source;
  }

  function unmountMermaid({ instance, container }: { instance: MermaidInstance; container: HTMLElement; context: RendererContext }): void {
    if (mountedInstances.get(container) !== instance) return;
    container.innerHTML = '';
    delete container.dataset.rendererAdapter;
    delete container.dataset.rendererSourceId;
    mountedInstances.delete(container);
  }

  return {
    id: MERMAID_ADAPTER_ID,
    displayName: 'Mermaid',
    validate: validateMermaid,
    mount: mountMermaid,
    prerender,
    update: updateMermaid,
    export: exportMermaid,
    unmount: unmountMermaid,
  };
}

let mermaidRendererPromise: Promise<MermaidRenderer> | null = null;

function loadMermaidRenderer(): Promise<MermaidRenderer> {
  mermaidRendererPromise ??= import('mermaid').then((module) => module.default as unknown as MermaidRenderer);
  return mermaidRendererPromise;
}

export const mermaidAdapter = createMermaidAdapter(loadMermaidRenderer);

import { describe, expect, it, vi } from 'vitest';
import { testPaletteA, testPaletteB } from '../../test/palettes';
import type { AdapterDiagnostic, RendererContext } from '../core/types';
import {
  createMermaidAdapter,
  createMermaidConfig,
  type MermaidRenderResult,
  type MermaidRenderer,
  type MermaidSource,
} from './mermaidAdapter';

function createRenderer(overrides: Partial<MermaidRenderer> = {}) {
  const calls: { initialize: Record<string, unknown>[]; render: Array<{ id: string; source: string }> } = {
    initialize: [],
    render: [],
  };
  const renderer: MermaidRenderer = {
    initialize: (config) => calls.initialize.push(config),
    render: (id, source): MermaidRenderResult => {
      calls.render.push({ id, source });
      return {
        svg: `<svg data-render-id="${id}" data-render-length="${source.length}"><script>bad()</script><g onclick="bad()"><text>Rendered</text></g></svg>`,
      };
    },
    ...overrides,
  };
  return { calls, renderer };
}

function createContext(diagnostics: AdapterDiagnostic[] = [], isVisible = true): RendererContext {
  return {
    lessonId: 'test-lesson',
    sectionId: 'test-section',
    blockId: 'test-block',
    rendererId: 'mermaid',
    phase: 'app',
    theme: 'dark',
    palette: testPaletteA,
    reducedMotion: false,
    isMobile: false,
    isVisible,
    containerSize: { width: 480, height: 240 },
    reportDiagnostic: (diagnostic) => diagnostics.push(diagnostic),
    scheduleAfterVisible: (callback) => callback(),
  };
}

const flowchartSource: MermaidSource = {
  sourceId: 'flowchart-source',
  diagramId: 'flowchart-source',
  source: 'flowchart LR\n  A --> B',
  theme: 'dark',
};

describe('mermaidAdapter', () => {
  it('returns the expected validation result shape for valid source', () => {
    const adapter = createMermaidAdapter(createRenderer().renderer);

    expect(adapter.validate(flowchartSource)).toEqual({ ok: true, source: flowchartSource, diagnostics: [] });
  });

  it('renders valid Mermaid source and sanitizes generated SVG', async () => {
    const { calls, renderer } = createRenderer();
    const adapter = createMermaidAdapter(renderer);
    const container = document.createElement('div');
    const instance = await adapter.mount({ source: flowchartSource, container, context: createContext() });

    expect(calls.initialize[0]).toMatchObject({ startOnLoad: false, securityLevel: 'strict' });
    expect(calls.render).toEqual([{ id: flowchartSource.diagramId, source: flowchartSource.source }]);
    expect(container.querySelector('svg')).not.toBeNull();
    expect(container.querySelector('script')).toBeNull();
    expect(container.innerHTML).not.toContain('onclick');
    expect(container.dataset.mermaidSource).toBeUndefined();
    expect(instance.source).toBe(flowchartSource);
  });

  it('reports invalid diagram source through validation diagnostics', () => {
    const adapter = createMermaidAdapter(createRenderer().renderer);
    const validation = adapter.validate({ ...flowchartSource, source: 'not a diagram' });

    expect(validation.ok).toBe(false);
    expect(validation.diagnostics[0]).toMatchObject({
      rendererId: 'mermaid',
      severity: 'error',
      code: 'mermaid-unknown-diagram',
    });
  });

  it('reports render errors without exposing source text in the DOM fallback', async () => {
    const diagnostics: AdapterDiagnostic[] = [];
    const adapter = createMermaidAdapter({
      initialize: () => undefined,
      render: () => Promise.reject(new Error('render failed')),
    });
    const container = document.createElement('div');
    const source = { ...flowchartSource, source: 'flowchart LR\n  A[raw-secret] --> B' };

    await expect(adapter.mount({ source, container, context: createContext(diagnostics) })).rejects.toThrow(
      'render failed',
    );

    expect(container.textContent).toBe('Mermaid diagram could not be rendered.');
    expect(container.textContent).not.toContain('raw-secret');
    expect(container.dataset.rendererSourceId).toBe(source.sourceId);
    expect(diagnostics).toContainEqual(expect.objectContaining({ code: 'mermaid-render-error' }));
  });

  it('rerenders when source changes', async () => {
    const adapter = createMermaidAdapter(createRenderer().renderer);
    const container = document.createElement('div');
    const context = createContext();
    const instance = await adapter.mount({ source: flowchartSource, container, context });
    const nextSource = { ...flowchartSource, source: 'flowchart LR\n  A --> C' };

    const nextInstance = await adapter.update?.({ source: nextSource, instance, container, context });

    expect(nextInstance?.source).toEqual(nextSource);
    expect(container.dataset.rendererSourceId).toBe(nextSource.sourceId);
    expect(container.dataset.rendererSourceKey).toBeUndefined();
  });

  it('cleans up generated SVG on unmount', async () => {
    const adapter = createMermaidAdapter(createRenderer().renderer);
    const container = document.createElement('div');
    const context = createContext();
    const instance = await adapter.mount({ source: flowchartSource, container, context });

    adapter.unmount({ instance, container, context });

    expect(container.innerHTML).toBe('');
    expect(container.dataset.rendererAdapter).toBeUndefined();
    expect(container.dataset.mermaidSource).toBeUndefined();
    expect(container.dataset.rendererSourceKey).toBeUndefined();
  });

  it('preserves canonical source for export', () => {
    const adapter = createMermaidAdapter(createRenderer().renderer);
    const exported = adapter.export?.({
      source: flowchartSource,
      instance: null,
      target: { kind: 'json' },
      context: createContext(),
    });

    expect(exported).toBe(flowchartSource);
  });

  it('skips duplicate initialization for unchanged source', async () => {
    const diagnostics: AdapterDiagnostic[] = [];
    const { calls, renderer } = createRenderer();
    const adapter = createMermaidAdapter(renderer);
    const container = document.createElement('div');
    const context = createContext(diagnostics);
    const firstInstance = await adapter.mount({ source: flowchartSource, container, context });
    const secondInstance = await adapter.mount({ source: flowchartSource, container, context });

    expect(secondInstance).toBe(firstInstance);
    expect(calls.render).toHaveLength(1);
    expect(diagnostics).toContainEqual(expect.objectContaining({ code: 'mermaid-duplicate-mount-skipped' }));
  });

  it('reports hidden-container risk', async () => {
    const diagnostics: AdapterDiagnostic[] = [];
    const adapter = createMermaidAdapter(createRenderer().renderer);

    await adapter.mount({ source: flowchartSource, container: document.createElement('div'), context: createContext(diagnostics, false) });

    expect(diagnostics).toContainEqual(expect.objectContaining({ code: 'mermaid-hidden-container' }));
  });
});

describe('Mermaid theme from design tokens (gate G5)', () => {
  it('U2: measures and renders text with the app font, which a diagram cannot override', () => {
    for (const palette of [testPaletteA, testPaletteB]) {
      const config = createMermaidConfig('dark', palette) as { fontFamily: string; themeVariables: Record<string, string>; secure: string[] };
      expect(config.fontFamily).toBe(palette.fontFamily);
      expect(config.themeVariables.fontFamily).toBe(palette.fontFamily);
      expect(config.secure).toEqual(expect.arrayContaining(['fontFamily', 'themeVariables']));
    }
  });

  it('takes text and line colors from the palette', () => {
    const config = createMermaidConfig('light', testPaletteB) as { themeVariables: Record<string, string> };
    expect(config.themeVariables).toMatchObject({ textColor: testPaletteB.text, primaryTextColor: testPaletteB.text, lineColor: testPaletteB.muted });
  });

  it('initializes Mermaid with the palette of the render context', async () => {
    const { calls, renderer } = createRenderer();
    const adapter = createMermaidAdapter(renderer);
    const context = { ...createContext(), palette: testPaletteB };
    await adapter.mount({ source: flowchartSource, container: document.createElement('div'), context });

    expect(calls.initialize[0]).toMatchObject({ fontFamily: testPaletteB.fontFamily, themeVariables: { textColor: testPaletteB.text } });
  });
});

describe('drawing ahead of the Print menu', () => {
  it('draws one source once, and then shows it at once', async () => {
    const render = vi.fn(async () => ({ svg: '<svg><g></g></svg>' }));
    const adapter = createMermaidAdapter({ initialize: () => undefined, render });
    const source = { sourceId: 'p', diagramId: 'p', source: 'flowchart LR\n A-->B', theme: 'light' as const };
    const container = document.createElement('div');
    const context = { reportDiagnostic: () => undefined, isVisible: true, palette: testPaletteA } as never;

    await Promise.all([adapter.prerender(source, testPaletteA), adapter.prerender(source, testPaletteA)]);
    const shown = adapter.mount({ source, container, context });

    expect(render).toHaveBeenCalledTimes(1);
    expect(shown).not.toBeInstanceOf(Promise);
    expect(container.querySelector('svg')).not.toBeNull();
  });
});


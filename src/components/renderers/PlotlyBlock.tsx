import { useEffect, useRef, useState } from 'react';
import { mobileMediaQuery } from '../../design/breakpoints';
import { readRendererPalette } from '../../design/tokens';
import { createLifecycleInstance, type RendererLifecycleInstance } from '../../renderers/core/lifecycle';
import type { AdapterDiagnostic, RendererContext } from '../../renderers/core/types';
import {
  getPlotlySourceKey,
  plotlyAdapter,
  type PlotlyInstance,
  type PlotlySource,
} from '../../renderers/plotly/plotlyAdapter';

type PlotlyBlockProps = {
  source: PlotlySource;
  lessonId: string;
  sectionId: string;
  theme: RendererContext['theme'];
  layoutKey: string;
  adapter?: typeof plotlyAdapter;
  /** Called with the chart's element each time it has been drawn, to listen to its events. */
  onDrawn?: (chart: HTMLElement) => void;
};

export function PlotlyBlock({ source, lessonId, sectionId, theme, layoutKey, adapter = plotlyAdapter, onDrawn }: PlotlyBlockProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const lifecycleRef = useRef<RendererLifecycleInstance<PlotlyInstance> | null>(null);
  const requestIdRef = useRef(0);
  const [diagnostics, setDiagnostics] = useState<AdapterDiagnostic[]>([]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;

    const requestId = requestIdRef.current + 1;
    requestIdRef.current = requestId;
    let cancelled = false;
    const nextDiagnostics: AdapterDiagnostic[] = [];
    const context = createPlotlyContext({
      blockId: source.sourceId,
      container,
      lessonId,
      reportDiagnostic: (diagnostic) => nextDiagnostics.push(diagnostic),
      sectionId,
      theme,
    });
    const validation = adapter.validate(source);
    const currentLifecycle = lifecycleRef.current;

    if (!validation.ok) {
      if (currentLifecycle) {
        adapter.unmount({ instance: currentLifecycle.instance, container, context });
        lifecycleRef.current = null;
      }

      container.textContent = validation.diagnostics[0]?.message ?? 'Plotly source could not be rendered.';
      container.dataset.rendererAdapter = adapter.id;
      container.dataset.rendererSourceId = source.sourceId;
      setDiagnostics([...validation.diagnostics, ...nextDiagnostics]);
      return undefined;
    }

    const sourceKey = getPlotlySourceKey(validation.source);
    if (currentLifecycle?.adapterId === adapter.id && currentLifecycle.sourceKey === sourceKey) {
      adapter.resize?.({ instance: currentLifecycle.instance, container, context });
      setDiagnostics([...validation.diagnostics, ...nextDiagnostics]);
      return undefined;
    }

    const result = currentLifecycle?.adapterId === adapter.id
      ? adapter.update?.({ source: validation.source, instance: currentLifecycle.instance, container, context }) ??
        adapter.mount({ source: validation.source, container, context })
      : adapter.mount({ source: validation.source, container, context });

    Promise.resolve(result)
      .then((instance) => {
        if (cancelled || requestIdRef.current !== requestId) return;
        lifecycleRef.current = createLifecycleInstance(adapter.id, sourceKey, instance);
        setDiagnostics([...validation.diagnostics, ...nextDiagnostics]);
        if (instance.mounted) onDrawn?.(container);
      })
      .catch(() => {
        if (!cancelled && requestIdRef.current === requestId) setDiagnostics([...validation.diagnostics, ...nextDiagnostics]);
      });

    return () => {
      cancelled = true;
    };
  }, [adapter, layoutKey, lessonId, onDrawn, sectionId, source, theme]);

  // The page can narrow or widen with no change of props, as when the notes page slides.
  useEffect(() => {
    const container = containerRef.current;
    if (!container || typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(() => {
      const lifecycle = lifecycleRef.current;
      if (!lifecycle) return;
      const context = createPlotlyContext({ blockId: lifecycle.instance.source.sourceId, container, lessonId, reportDiagnostic: () => undefined, sectionId, theme });
      adapter.resize?.({ instance: lifecycle.instance, container, context });
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, [adapter, lessonId, sectionId, theme]);

  useEffect(() => {
    return () => {
      const container = containerRef.current;
      const lifecycle = lifecycleRef.current;
      if (!container || !lifecycle) return;

      const context = createPlotlyContext({
        blockId: lifecycle.instance.source.sourceId,
        container,
        lessonId,
        reportDiagnostic: () => undefined,
        sectionId,
        theme,
      });
      adapter.unmount({ instance: lifecycle.instance, container, context });
      lifecycleRef.current = null;
    };
  }, [adapter, lessonId, sectionId, theme]);

  return (
    <figure className="plotly-block" data-source-id={source.sourceId}>
      <div ref={containerRef} className="plotly-frame" role="group" aria-label={source.title || 'Interactive Plotly chart'} />
      {diagnostics.length ? (
        <figcaption className="renderer-diagnostic" role="status">
          {diagnostics[0].message}
        </figcaption>
      ) : null}
    </figure>
  );
}

function createPlotlyContext({
  blockId,
  container,
  lessonId,
  reportDiagnostic,
  sectionId,
  theme,
}: {
  blockId: string;
  container: HTMLElement;
  lessonId: string;
  reportDiagnostic: (diagnostic: AdapterDiagnostic) => void;
  sectionId: string;
  theme: RendererContext['theme'];
}): RendererContext {
  const rect = container.getBoundingClientRect?.();
  const width = Math.round(Math.max(container.clientWidth, rect?.width ?? 0));
  const height = Math.round(Math.max(container.clientHeight, rect?.height ?? 0));

  return {
    lessonId,
    sectionId,
    blockId,
    rendererId: plotlyAdapter.id,
    phase: 'app',
    theme,
    reducedMotion: document.documentElement.dataset.motion === 'reduced',
    palette: readRendererPalette(),
    isMobile: window.matchMedia?.(mobileMediaQuery).matches ?? false,
    isVisible: width >= 40,
    containerSize: { width, height },
    reportDiagnostic,
    scheduleAfterVisible: (callback) => {
      requestAnimationFrame(() => requestAnimationFrame(callback));
    },
  };
}

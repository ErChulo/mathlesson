import { mobileMediaQuery } from '../../design/breakpoints';
import { readRendererPalette } from '../../design/tokens';
import { useEffect, useRef, useState } from 'react';
import { createLifecycleInstance, hasSameLifecycleSource, type RendererLifecycleInstance } from '../../renderers/core/lifecycle';
import type { AdapterDiagnostic, RendererContext } from '../../renderers/core/types';
import {
  getKaTeXSourceKey,
  KATEX_SAFE_FALLBACK,
  katexAdapter,
  type KaTeXInstance,
  type KaTeXSource,
} from '../../renderers/katex/katexAdapter';

type KaTeXBlockProps = {
  source: KaTeXSource;
  lessonId: string;
  sectionId: string;
  adapter?: typeof katexAdapter;
};

// KaTeX (code, CSS, fonts) loads on the first mount, not with the app (gate G6).
export function KaTeXBlock({ source, lessonId, sectionId, adapter = katexAdapter }: KaTeXBlockProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const lifecycleRef = useRef<RendererLifecycleInstance<KaTeXInstance> | null>(null);
  const [diagnostics, setDiagnostics] = useState<AdapterDiagnostic[]>([]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;

    let cancelled = false;
    const sourceKey = getKaTeXSourceKey(source);
    const currentLifecycle = lifecycleRef.current;
    if (hasSameLifecycleSource(currentLifecycle, adapter.id, sourceKey)) return undefined;

    const nextDiagnostics: AdapterDiagnostic[] = [];
    const context = createKaTeXContext({
      adapterId: adapter.id,
      blockId: source.sourceId,
      container,
      lessonId,
      reportDiagnostic: (diagnostic) => nextDiagnostics.push(diagnostic),
      sectionId,
    });
    const validation = adapter.validate(source);

    if (currentLifecycle) {
      adapter.unmount({ instance: currentLifecycle.instance, container, context });
      lifecycleRef.current = null;
    }

    if (!validation.ok) {
      container.textContent = KATEX_SAFE_FALLBACK;
      container.dataset.rendererAdapter = adapter.id;
      container.dataset.rendererSourceId = source.sourceId;
      setDiagnostics([...validation.diagnostics, ...nextDiagnostics]);
      return undefined;
    }

    Promise.resolve(adapter.mount({ source: validation.source, container, context }))
      .then((instance) => {
        if (cancelled) {
          adapter.unmount({ instance, container, context });
          return;
        }
        lifecycleRef.current = createLifecycleInstance(adapter.id, sourceKey, instance);
        setDiagnostics([...validation.diagnostics, ...nextDiagnostics]);
      })
      .catch(() => {
        if (cancelled) {
          container.textContent = '';
          return;
        }
        setDiagnostics([...validation.diagnostics, ...nextDiagnostics]);
      });

    return () => {
      cancelled = true;
      if (!lifecycleRef.current) return;
      adapter.unmount({ instance: lifecycleRef.current.instance, container, context });
      lifecycleRef.current = null;
    };
  }, [adapter, lessonId, sectionId, source]);

  const className = source.displayMode ? 'katex-block display' : 'katex-block inline';

  return (
    <figure className={className} data-source-id={source.sourceId}>
      <div ref={containerRef} aria-label="Rendered mathematical expression" />
      {diagnostics.length ? (
        <figcaption className="renderer-diagnostic" role="status">
          {diagnostics[0].message}
        </figcaption>
      ) : null}
    </figure>
  );
}

function createKaTeXContext({
  adapterId,
  blockId,
  container,
  lessonId,
  reportDiagnostic,
  sectionId,
}: {
  adapterId: string;
  blockId: string;
  container: HTMLElement;
  lessonId: string;
  reportDiagnostic: (diagnostic: AdapterDiagnostic) => void;
  sectionId: string;
}): RendererContext {
  return {
    lessonId,
    sectionId,
    blockId,
    rendererId: adapterId,
    phase: 'app',
    theme: document.documentElement.dataset.theme === 'light' ? 'light' : 'dark',
    reducedMotion: document.documentElement.dataset.motion === 'reduced',
    palette: readRendererPalette(),
    isMobile: window.matchMedia?.(mobileMediaQuery).matches ?? false,
    isVisible: true,
    containerSize: {
      width: container.clientWidth,
      height: container.clientHeight,
    },
    reportDiagnostic,
    scheduleAfterVisible: (callback) => callback(),
  };
}

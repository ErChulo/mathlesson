import { useEffect, useRef, useState } from 'react';
import { mobileMediaQuery } from '../../design/breakpoints';
import { readRendererPalette } from '../../design/tokens';
import type { RendererContext } from '../../renderers/core/types';
import { mathliveAdapter, type MathLiveInstance, type MathLiveSource } from '../../renderers/mathlive/mathliveAdapter';

type AnswerFieldProps = {
  sourceId: string;
  lessonId: string;
  sectionId: string;
  kind: MathLiveSource['kind'];
  /** Read when the field mounts. Change the React key to load another value. */
  initialValue?: string;
  disabled?: boolean;
  onInput?: (value: string) => void;
  /** The mounted field, or null when it goes away. */
  onReady?: (instance: MathLiveInstance | null) => void;
  adapter?: typeof mathliveAdapter;
};

export function AnswerField({ sourceId, lessonId, sectionId, kind, initialValue, disabled, onInput, onReady, adapter = mathliveAdapter }: AnswerFieldProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [instance, setInstance] = useState<MathLiveInstance | null>(null);
  const [notice, setNotice] = useState('');
  const latest = useRef({ initialValue, onInput, onReady });
  latest.current = { initialValue, onInput, onReady };

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;
    let cancelled = false;
    let mounted: MathLiveInstance | null = null;
    const context: RendererContext = {
      lessonId,
      sectionId,
      blockId: sourceId,
      rendererId: adapter.id,
      phase: 'app',
      theme: document.documentElement.dataset.theme === 'light' ? 'light' : 'dark',
      reducedMotion: document.documentElement.dataset.motion === 'reduced',
      palette: readRendererPalette(),
      isMobile: window.matchMedia?.(mobileMediaQuery).matches ?? false,
      isVisible: true,
      containerSize: { width: container.clientWidth, height: container.clientHeight },
      reportDiagnostic: (diagnostic) => {
        if (!cancelled) setNotice(diagnostic.message);
      },
      scheduleAfterVisible: (callback) => callback(),
    };
    const source: MathLiveSource = {
      sourceId,
      label: 'Your answer',
      kind,
      value: latest.current.initialValue,
      onInput: (value) => latest.current.onInput?.(value),
    };
    void adapter.mount({ source, container, context }).then((result) => {
      if (cancelled) {
        adapter.unmount({ instance: result, container, context });
        return;
      }
      mounted = result;
      setInstance(result);
      latest.current.onReady?.(result);
    });
    return () => {
      cancelled = true;
      if (!mounted) return;
      latest.current.onReady?.(null);
      adapter.unmount({ instance: mounted, container, context });
      setInstance(null);
    };
  }, [adapter, kind, lessonId, sectionId, sourceId]);

  useEffect(() => {
    if (disabled) instance?.lock();
  }, [disabled, instance]);

  return (
    <>
      <div ref={containerRef} className="answer-host" />
      {notice ? <p className="renderer-diagnostic">{notice}</p> : null}
    </>
  );
}

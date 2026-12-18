import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { storageKeys } from '../../app/storageKeys';
import { mobileMediaQuery } from '../../design/breakpoints';
import { readRendererPalette } from '../../design/tokens';
import type { RendererContext } from '../../renderers/core/types';
import { mathliveAdapter, type MathLiveInstance, type MathLiveSource } from '../../renderers/mathlive/mathliveAdapter';

const UPRIGHT_PHONE = `${mobileMediaQuery} and (orientation: portrait)`;

function hintWanted() {
  try {
    if (window.localStorage.getItem(storageKeys.rotateHint)) return false;
  } catch {
    // Storage is unavailable: the hint can still be dismissed for this field.
  }
  return window.matchMedia?.(UPRIGHT_PHONE).matches ?? false;
}

type AnswerFieldProps = {
  sourceId: string;
  lessonId: string;
  sectionId: string;
  kind: MathLiveSource['kind'];
  /** An answer in actuarial notation (ADR-0040). */
  notation?: MathLiveSource['notation'];
  /** Read when the field mounts. Change the React key to load another value. */
  initialValue?: string;
  disabled?: boolean;
  onInput?: (value: string) => void;
  /** The mounted field, or null when it goes away. */
  onReady?: (instance: MathLiveInstance | null) => void;
  adapter?: typeof mathliveAdapter;
};

export function AnswerField({ sourceId, lessonId, sectionId, kind, notation, initialValue, disabled, onInput, onReady, adapter = mathliveAdapter }: AnswerFieldProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [instance, setInstance] = useState<MathLiveInstance | null>(null);
  const [notice, setNotice] = useState('');
  const [hinting, setHinting] = useState(false);

  // Turning the phone takes the hint away.
  useEffect(() => {
    if (!hinting) return undefined;
    const upright = window.matchMedia(UPRIGHT_PHONE);
    const turned = () => setHinting(upright.matches);
    upright.addEventListener('change', turned);
    return () => upright.removeEventListener('change', turned);
  }, [hinting]);

  function dismissHint() {
    try {
      window.localStorage.setItem(storageKeys.rotateHint, '1');
    } catch {
      // Nothing to remember it with.
    }
    setHinting(false);
  }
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
      ...(notation ? { notation } : {}),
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
  }, [adapter, kind, notation, lessonId, sectionId, sourceId]);

  useEffect(() => {
    if (disabled) instance?.lock();
  }, [disabled, instance]);

  return (
    <>
      <div
        ref={containerRef}
        className="answer-host"
        onFocus={() => setHinting(kind === 'math' && hintWanted())}
        onBlur={(event) => {
          if (!(event.relatedTarget as Element | null)?.closest('.rotate-hint')) setHinting(false);
        }}
      />
      {hinting
        ? createPortal(
            <div className="rotate-hint">
              <p role="status" aria-label="Math input tip">
                <strong>LaTeX input tip:</strong> rotate landscape only while entering a math answer. Return to portrait after the answer is
                entered.
              </p>
              {/* A press must not take the focus from the field. */}
              <button data-tip="dismiss-hint" type="button" onPointerDown={(event) => event.preventDefault()} onClick={dismissHint}>
                Dismiss
              </button>
            </div>,
            document.body,
          )
        : null}
      {notice ? <p className="renderer-diagnostic">{notice}</p> : null}
    </>
  );
}

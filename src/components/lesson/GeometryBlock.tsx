import { useEffect, useRef, useState } from 'react';
import { mobileMediaQuery } from '../../design/breakpoints';
import { readRendererPalette } from '../../design/tokens';
import type { BoardName } from '../../renderers/jsxgraph/boardNames';
import type { RendererContext } from '../../renderers/core/types';
import { loadBoards } from '../../scripts/native';
import { jsxgraphAdapter, type JsxGraphInstance } from '../../renderers/jsxgraph/jsxgraphAdapter';

/** The boards' colors, from the design tokens. Kept here, out of the initial chunk. */
function readBoardColors() {
  const style = getComputedStyle(document.documentElement);
  const token = (name: string) => style.getPropertyValue(name).trim();
  return {
    text: token('--color-text'),
    muted: token('--color-text-muted'),
    accent: token('--color-accent'),
    highlight: token('--color-warning'),
    surface: token('--color-surface'),
  };
}

type GeometryBlockProps = {
  board?: BoardName;
  /** The lesson's own board code, run as v4.9.22 ran it. */
  code?: string;
  title: string;
  height: number;
  sourceId: string;
  lessonId: string;
  sectionId: string;
  theme: RendererContext['theme'];
};

export function GeometryBlock({ board, code, title, height, sourceId, lessonId, sectionId, theme }: GeometryBlockProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;
    let cancelled = false;
    let mounted: JsxGraphInstance | null = null;
    const context: RendererContext = {
      lessonId,
      sectionId,
      blockId: sourceId,
      rendererId: jsxgraphAdapter.id,
      phase: 'app',
      theme,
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
    const draw =
      code === undefined
        ? undefined
        : (made: unknown) => {
            const { JXG } = window as unknown as { JXG: unknown };
            new Function('board', 'JXG', 'wrap', code)(made, JXG, container.parentElement);
          };
    const mount = () => jsxgraphAdapter.mount({ source: { sourceId, board, draw, title, height, colors: readBoardColors() }, container, context });
    void (code === undefined || loadBoards.now() ? Promise.resolve(mount()) : loadBoards().then(mount))
      .then((instance) => {
        if (cancelled) jsxgraphAdapter.unmount({ instance, container, context });
        else mounted = instance;
      })
      .catch((cause: Error) => {
        if (!cancelled) setNotice(`Geometry board: ${cause.message}`);
      });
    return () => {
      cancelled = true;
      if (mounted) jsxgraphAdapter.unmount({ instance: mounted, container, context });
    };
  }, [board, code, height, lessonId, sectionId, sourceId, theme, title]);

  return (
    <figure className="geometry-board">
      <figcaption>{title}</figcaption>
      {/* JSXGraph wants an id and sets its own role here, so the figure carries the name. The height is the lesson's. */}
      <div className="geometry-frame">
        <div ref={containerRef} id={sourceId} className="jxgbox" style={{ height }} />
      </div>
      {notice ? <p className="renderer-diagnostic">{notice}</p> : null}
    </figure>
  );
}

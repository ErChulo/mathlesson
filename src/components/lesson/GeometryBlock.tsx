import { useEffect, useMemo, useRef, useState } from 'react';
import { mobileMediaQuery } from '../../design/breakpoints';
import { readRendererPalette } from '../../design/tokens';
import type { BoardName } from '../../renderers/jsxgraph/boardNames';
import type { RendererContext } from '../../renderers/core/types';
import { checkBoardScript, runBoardScript, type ScriptBoard } from '../../scripts/board';
import SandboxBoard from './SandboxBoard';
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
  /** The lesson's own board code, read and carried out by the app. */
  code?: string;
  title: string;
  height: number;
  sourceId: string;
  lessonId: string;
  sectionId: string;
  theme: RendererContext['theme'];
};

/** Whether the app's own reader can take this board; if not, it runs in the sandbox (ADR-0037). */
function readable(code: string) {
  try {
    checkBoardScript(code);
    return true;
  } catch {
    return false;
  }
}

export function GeometryBlock(props: GeometryBlockProps) {
  const { code, title, height, theme } = props;
  const sandboxed = useMemo(() => code !== undefined && code.trim() !== '' && !readable(code), [code]);
  // A new script or theme starts a new frame.
  return sandboxed ? <SandboxBoard key={`${theme}\n${code}`} code={code!} title={title} height={height} /> : <DrawnBoard {...props} />;
}

function DrawnBoard({ board, code, title, height, sourceId, lessonId, sectionId, theme }: GeometryBlockProps) {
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
    void jsxgraphAdapter
      .mount({ source: { sourceId, board, draw: code === undefined ? undefined : (made, colors) => runBoardScript(code, made as unknown as ScriptBoard, colors), title, height, colors: readBoardColors() }, container, context })
      .then((instance) => {
        if (cancelled) jsxgraphAdapter.unmount({ instance, container, context });
        else mounted = instance;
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

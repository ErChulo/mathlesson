// Geometry boards behind the adapter contract (ADR-0009). A board is created only once its
// container has a size, because JSXGraph measures it, and follows the container afterwards.
import { loadable } from '../../scripts/loadable';
import { createAdapterDiagnostic } from '../core/diagnostics';
import type { AdapterValidation, RendererAdapter, RendererContext } from '../core/types';
import { isBoardName, type BoardName } from './boardNames';
import { BOARDS, type Board, type BoardColors } from './boards';

const JSXGRAPH_ADAPTER_ID = 'jsxgraph' as const;
const minimumUsableWidth = 40;

export type BoardSource = {
  sourceId: string;
  /** A built-in board, or `draw` for a lesson's own board code (ADR-0032). */
  board?: BoardName;
  draw?: (board: Board, colors: BoardColors) => void;
  title: string;
  height: number;
  colors: BoardColors;
};

export type JsxGraphRuntime = {
  initBoard(container: HTMLElement, colors: BoardColors): Board;
  freeBoard(board: Board): void;
};

export type JsxGraphInstance = { adapterId: 'jsxgraph'; destroy(): void };

function validate(source: unknown): AdapterValidation<BoardSource> {
  const candidate = source as Partial<BoardSource> | null;
  if (candidate && typeof candidate.sourceId === 'string' && (isBoardName(candidate.board) || typeof candidate.draw === 'function') && typeof candidate.height === 'number') {
    return { ok: true, source: candidate as BoardSource, diagnostics: [] };
  }
  const diagnostic = createAdapterDiagnostic({
    severity: 'error',
    rendererId: JSXGRAPH_ADAPTER_ID,
    code: 'jsxgraph-invalid-source',
    message: 'This geometry board is not one the app can draw.',
  });
  return { ok: false, fallbackSource: source, diagnostics: [diagnostic] };
}

export function createJsxGraphAdapter(load: () => JsxGraphRuntime | Promise<JsxGraphRuntime>) {
  async function mount({ source, container, context }: { source: BoardSource; container: HTMLElement; context: RendererContext }): Promise<JsxGraphInstance> {
    let runtime: JsxGraphRuntime;
    try {
      const got = load();
      // Not awaited when already here, so that the board is drawn in the same pass.
      runtime = got instanceof Promise ? await got : got;
    } catch (cause) {
      context.reportDiagnostic(
        createAdapterDiagnostic({
          severity: 'error',
          rendererId: JSXGRAPH_ADAPTER_ID,
          code: 'jsxgraph-load-error',
          message: 'The geometry board could not load.',
          cause,
        }),
      );
      return { adapterId: JSXGRAPH_ADAPTER_ID, destroy: () => {} };
    }

    // JSXGraph writes its size onto the container. Measuring that would feed back into itself, so
    // the width comes from the frame around it and the height from the lesson.
    const frame = container.parentElement ?? container;
    let board: Board | null = null;
    let fitted = 0;
    const fit = () => {
      const width = frame.clientWidth;
      if (width < minimumUsableWidth || width === fitted) return;
      fitted = width;
      if (board) {
        board.resizeContainer(width, source.height);
        return;
      }
      board = runtime.initBoard(container, source.colors);
      try {
        board.suspendUpdate();
        const draw = source.draw ?? BOARDS[source.board!];
        draw(board, source.colors);
        board.unsuspendUpdate();
      } catch (cause) {
        context.reportDiagnostic(
          createAdapterDiagnostic({
            severity: 'error',
            rendererId: JSXGRAPH_ADAPTER_ID,
            code: 'jsxgraph-script-error',
            message: `Geometry board: ${(cause as Error).message}`,
            cause,
          }),
        );
      }
    };
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(fit);
    observer?.observe(frame);
    fit();

    return {
      adapterId: JSXGRAPH_ADAPTER_ID,
      destroy: () => {
        observer?.disconnect();
        if (board) runtime.freeBoard(board);
        board = null;
        container.replaceChildren();
      },
    };
  }

  return {
    id: JSXGRAPH_ADAPTER_ID,
    displayName: 'JSXGraph',
    validate,
    mount,
    unmount({ instance }: { instance: JsxGraphInstance; container: HTMLElement; context: RendererContext }) {
      instance.destroy();
    },
  } satisfies RendererAdapter<BoardSource, JsxGraphInstance>;
}

export const loadBoardRuntime = loadable(async () => (await import('./jsxgraphRuntime')).runtime);
export const jsxgraphAdapter = createJsxGraphAdapter(() => loadBoardRuntime.now() ?? loadBoardRuntime());

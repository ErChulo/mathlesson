// Loaded only through import() from jsxgraphAdapter.ts (gate G6). Its stylesheet is not used:
// the few rules the boards need are in src/styles/app.css, with the app's tokens.
import JXG from 'jsxgraph';
import type { Board, BoardColors } from './boards';
import type { JsxGraphRuntime } from './jsxgraphAdapter';

// Text is drawn in the SVG, not set as HTML.
JXG.Options.text.display = 'internal';

type Library = {
  JSXGraph: { initBoard(box: HTMLElement, attributes: Record<string, unknown>): Board; freeBoard(board: Board): void };
};
const library = JXG as unknown as Library;

export const runtime: JsxGraphRuntime = {
  initBoard(container: HTMLElement, colors: BoardColors) {
    const axis = { strokeColor: colors.muted, ticks: { strokeColor: colors.muted, label: { color: colors.muted } } };
    return library.JSXGraph.initBoard(container, {
      boundingbox: [-5, 5, 5, -5],
      axis: true,
      showNavigation: false,
      showCopyright: false,
      keepAspectRatio: false,
      resize: { enabled: false },
      pan: { enabled: true, needTwoFingers: true },
      zoom: { enabled: true, wheel: true, needCtrl: false, min: 0.1, max: 10 },
      defaultAxes: { x: axis, y: axis },
    });
  },
  freeBoard: (board) => library.JSXGraph.freeBoard(board),
};

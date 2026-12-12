// v4.9.22 JSXGRAPH_BOARDS, drawn with the theme's colors. Every argument is a number, an element or
// a function: a string would reach JSXGraph's expression parser, which runs it as code (ADR-0021).
import type { BoardName } from './boardNames';

export type BoardColors = { text: string; muted: string; accent: string; highlight: string; surface: string };

type Element = { X(): number; Value(): number };
export type Board = {
  create(type: string, parents: unknown[], attributes?: Record<string, unknown>): unknown;
  resizeContainer(width: number, height: number): void;
  suspendUpdate(): void;
  unsuspendUpdate(): void;
};

const note = (board: Board, at: [number, number], content: string | (() => string), color: string, fontSize: number) =>
  board.create('text', [...at, typeof content === 'string' ? () => content : content], { color, fontSize, fixed: true });

export const BOARDS: Record<BoardName, (board: Board, colors: BoardColors) => void> = {
  circleTheoremBoard(board, { text, muted, accent, highlight }) {
    const label = { color: text };
    const point = (x: number, name: string) => board.create('point', [x, 0], { name, color: accent, size: 5, label });
    const a = point(-3, 'A');
    const b = point(3, 'B');
    const middle = board.create('midpoint', [a, b], { name: 'M', color: highlight, size: 4, fixed: true, label });
    const circle = board.create('circle', [middle, a], { strokeColor: accent, strokeWidth: 2 });
    const p = board.create('glider', [0, 3, circle], { name: 'P', color: highlight, size: 6, label });
    const angle = board.create('angle', [a, p, b], { name: 'α', label, radius: 0.6, fillColor: highlight, fillOpacity: 0.25, strokeColor: highlight }) as Element;
    note(board, [-4.5, 4.2], () => `Angle APB = ${((angle.Value() * 180) / Math.PI).toFixed(1)}°`, text, 14);
    note(board, [-4.5, 3.5], 'Drag A, B, or P — the angle is always 90° when AB is a diameter.', muted, 12);
  },

  derivativeBoard(board, { text, muted, accent, highlight }) {
    const f = (x: number) => 0.1 * x ** 3 - x + 1;
    const df = (x: number) => 0.3 * x ** 2 - 1;
    // A parametric curve: `functiongraph` hands the parser the string 'x' itself.
    const curve = board.create('curve', [(t: number) => t, f, -5, 5], { strokeColor: accent, strokeWidth: 2.5 });
    const p = board.create('glider', [1, f(1), curve], { name: 'P', color: highlight, size: 6, label: { color: text } }) as Element;
    board.create('tangent', [p], { strokeColor: highlight, strokeWidth: 2, dash: 2 });
    note(board, [-4.5, 3.8], () => `x = ${p.X().toFixed(2)}  |  f(x) = ${f(p.X()).toFixed(3)}  |  f'(x) = ${df(p.X()).toFixed(3)}`, text, 13);
    note(board, [-4.5, 3.1], 'f(x) = 0.1x³ − x + 1  |  Drag P along the curve', muted, 12);
  },
};

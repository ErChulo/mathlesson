import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { RendererContext } from '../core/types';
import { BOARDS } from './boards';
import { createJsxGraphAdapter, type BoardSource, type JsxGraphRuntime } from './jsxgraphAdapter';

const colors = { text: 't', muted: 'm', accent: 'a', highlight: 'h', surface: 's' };
const source: BoardSource = { sourceId: 'b', board: 'derivativeBoard', title: 'Tangent', height: 340, colors };
const context = { reportDiagnostic: vi.fn() } as unknown as RendererContext;

/** Records what a board builder creates; texts are [x, y, content]. */
function fakeBoard() {
  const created: Array<{ type: string; parents: unknown[]; attributes?: Record<string, unknown> }> = [];
  return {
    created,
    create: vi.fn((type: string, parents: unknown[], attributes?: Record<string, unknown>) => {
      created.push({ type, parents, attributes });
      return { X: () => 2, Value: () => Math.PI / 2 };
    }),
    resizeContainer: vi.fn(),
    suspendUpdate: vi.fn(),
    unsuspendUpdate: vi.fn(),
  };
}

let resize: () => void = () => {};
const disconnect = vi.fn();
beforeEach(() => {
  disconnect.mockClear();
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(callback: () => void) {
        resize = callback;
      }
      observe() {}
      disconnect = disconnect;
    },
  );
});
afterEach(() => vi.unstubAllGlobals());

function setup() {
  const board = fakeBoard();
  const runtime: JsxGraphRuntime = { initBoard: vi.fn(() => board), freeBoard: vi.fn() };
  const container = document.createElement('div');
  // JSXGraph writes its size onto the container, so the adapter measures the frame around it.
  const frame = document.createElement('div');
  frame.append(container);
  let width = 0;
  Object.defineProperty(frame, 'clientWidth', { get: () => width });
  const setWidth = (next: number) => {
    width = next;
    resize();
  };
  return { board, runtime, container, setWidth, adapter: createJsxGraphAdapter(() => Promise.resolve(runtime)) };
}

describe('JSXGraph adapter', () => {
  it('draws nothing while hidden, then once it has a size, then follows resizes', async () => {
    const { board, runtime, container, setWidth, adapter } = setup();

    await adapter.mount({ source, container, context });
    expect(runtime.initBoard).not.toHaveBeenCalled();

    setWidth(600);
    setWidth(320);

    expect(runtime.initBoard).toHaveBeenCalledTimes(1);
    expect(board.created.map((element) => element.type)).toContain('tangent');
    expect(board.resizeContainer).toHaveBeenLastCalledWith(320, 340);
  });

  it('keeps the lesson height and ignores notifications that change nothing, its own included', async () => {
    const { board, container, setWidth, adapter } = setup();
    Object.defineProperty(container, 'clientHeight', { get: () => 338 }); // inside a border

    await adapter.mount({ source, container, context });
    setWidth(600);
    setWidth(600);
    setWidth(600);

    expect(board.resizeContainer).not.toHaveBeenCalled();
    setWidth(320);
    expect(board.resizeContainer.mock.calls).toEqual([[320, 340]]);
  });

  it('frees the board and stops observing on unmount', async () => {
    const { board, runtime, container, setWidth, adapter } = setup();
    const instance = await adapter.mount({ source, container, context });
    setWidth(600);

    adapter.unmount({ instance, container, context });

    expect(runtime.freeBoard).toHaveBeenCalledWith(board);
    expect(disconnect).toHaveBeenCalled();
  });

  it('says so when the library cannot load', async () => {
    const container = document.createElement('div');
    const reportDiagnostic = vi.fn();
    const adapter = createJsxGraphAdapter(() => Promise.reject(new Error('offline')));

    await adapter.mount({ source, container, context: { reportDiagnostic } as unknown as RendererContext });

    expect(reportDiagnostic).toHaveBeenCalledWith(expect.objectContaining({ code: 'jsxgraph-load-error' }));
  });

  it('only knows the app boards, not lesson code', () => {
    const { adapter } = setup();

    expect(adapter.validate(source).ok).toBe(true);
    for (const board of ['inline', 'constructor', 'toString']) expect(adapter.validate({ ...source, board }).ok).toBe(false);
  });
});

describe('boards (v4.9.22 JSXGRAPH_BOARDS)', () => {
  const texts = (board: ReturnType<typeof fakeBoard>) =>
    board.created
      .filter((element) => element.type === 'text')
      .map((element) => element.parents[2])
      .map((content) => (typeof content === 'function' ? content() : content));

  // JSXGraph parses strings as code, and its functiongraph element adds one of its own.
  it.each(Object.entries(BOARDS))('%s passes no string and uses no functiongraph', (_, build) => {
    const board = fakeBoard();
    build(board, colors);

    expect(board.created.flatMap((element) => element.parents).filter((parent) => typeof parent === 'string')).toEqual([]);
    expect(board.created.map((element) => element.type)).not.toContain('functiongraph');
  });

  // SVG text: labels default to black, and HTML entities are shown as written.
  it.each(Object.entries(BOARDS))('%s labels points in the theme text color, with no entities', (_, build) => {
    const board = fakeBoard();
    build(board, colors);

    for (const { type, attributes } of board.created.filter((element) => ['point', 'midpoint', 'glider', 'angle'].includes(element.type))) {
      expect(attributes?.label, type).toMatchObject({ color: colors.text });
      expect(attributes?.name, type).toEqual(expect.not.stringContaining('&'));
    }
  });

  it('circle theorem: a glider on the circle over a diameter, with the live angle', () => {
    const board = fakeBoard();
    BOARDS.circleTheoremBoard(board, colors);

    expect(board.created.map((element) => element.type)).toEqual(['point', 'point', 'midpoint', 'circle', 'glider', 'angle', 'text', 'text']);
    expect(texts(board)[0]).toBe('Angle APB = 90.0°');
  });

  it('derivative explorer: f, a draggable point and its tangent, with live values', () => {
    const board = fakeBoard();
    BOARDS.derivativeBoard(board, colors);

    expect(board.created.map((element) => element.type)).toEqual(['curve', 'glider', 'tangent', 'text', 'text']);
    expect(texts(board)[0]).toBe("x = 2.00  |  f(x) = -0.200  |  f'(x) = 0.200");
  });
});

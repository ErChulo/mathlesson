// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { runBoardScript, type ScriptBoard } from './board';
import { runPlotFunction } from './plot';
import legacyPlots from './legacyPlots.fixture.json';

// The demo lesson's chart function, as v4.9.22 saved it in a lesson file.
const DEMO_PLOT = `(L,el) => {
  const months = ["Jan","Feb","Mar"];
  const cityA  = [34,38,48];
  Plotly.newPlot(el,[
    { x:months, y:cityA, name:"City A (North)", mode:"lines+markers", line:{color:"#5ecbff",width:2}, marker:{size:5} },
  ],{ ...L, xaxis:{...L.xaxis, title:"Month"}, yaxis:{...L.yaxis, title:"Temp (°F)"} },{displayModeBar:false,responsive:true});
}`;

describe('lesson chart functions of v4.9.22', () => {
  it('turns a plots function into the chart it describes', () => {
    const { data, layout, config } = runPlotFunction(DEMO_PLOT);
    expect(data).toEqual([{ x: ['Jan', 'Feb', 'Mar'], y: [34, 38, 48], name: 'City A (North)', mode: 'lines+markers', line: { color: '#5ecbff', width: 2 }, marker: { size: 5 } }]);
    expect(layout).toEqual({ xaxis: { title: 'Month' }, yaxis: { title: 'Temp (°F)' } });
    expect(config).toEqual({ displayModeBar: false, responsive: true });
    // Plotly only takes ordinary objects.
    expect(Object.getPrototypeOf(data[0])).toBe(Object.prototype);
  });

  it('computes data with functions, loops and Math, as the built-in lessons did', () => {
    const { data } = runPlotFunction(`function (L, el) {
      const xs = Array.from({length: 5}, (_, i) => i / 4);
      const B = (a, b, x) => x <= 0 || x >= 1 ? 0 : Math.pow(x, a - 1) * Math.pow(1 - x, b - 1);
      const traces = [[1,1],[2,2]].map(([a,b], i) => ({ x: xs, y: xs.map(x => B(a,b,x)), name: \`Beta(\${a},\${b})\`, line: { width: i === 1 ? 2.5 : 1.5 } }));
      Plotly.newPlot(el, traces, L);
    }`);
    expect(data.map((trace) => trace.name)).toEqual(['Beta(1,1)', 'Beta(2,2)']);
    expect(data[1].y).toEqual([0, 0.1875, 0.25, 0.1875, 0]);
  });

  // Copied from the lessons inside v4.9.22, line for line.
  it.each(Object.entries(legacyPlots))('reads the old file\'s %s', (_, source) => {
    const { data } = runPlotFunction(source);
    expect(data.length).toBeGreaterThan(0);
    for (const trace of data) expect((trace.y as number[]).every(Number.isFinite)).toBe(true);
  });

  it('keeps only display settings, and no links or addresses', () => {
    const { data, layout, config } = runPlotFunction(`(L, el) => Plotly.newPlot(el,
      [{ x: [1], y: [2], text: ['<a href="https://example.org">go</a>'] }],
      { images: [{ source: "https://example.org/a.png" }], title: "T" },
      { plotlyServerURL: "https://example.org", showLink: true, responsive: true })`);
    expect(JSON.stringify({ data, layout, config })).not.toContain('example.org');
    expect(data[0].text).toEqual(['go']);
    expect(config).toEqual({ responsive: true });
  });

  it.each([
    '() => fetch("https://example.org")',
    '(L, el) => { document.title = "x"; }',
    '(L, el) => { el.innerHTML = "<b>x</b>"; }',
    '(L, el) => { while (true) {} }',
    '(L, el) => 1',
    'not a function',
  ])('refuses %s', (source) => expect(() => runPlotFunction(source)).toThrow());
});

/** A board that records what a script asks JSXGraph to make. */
function recorder() {
  const made: Array<{ type: string; parents: unknown[]; attributes: Record<string, unknown> }> = [];
  const events: Array<[string, () => void]> = [];
  const board: ScriptBoard = {
    create(type, parents, attributes = {}) {
      made.push({ type, parents, attributes });
      return { X: () => 2, Y: () => 3, Value: () => 1, on: (name: string, fn: () => void) => events.push([name, fn]), setAttribute: () => {} };
    },
    on: (name, fn) => events.push([name, fn]),
    suspendUpdate: () => {},
    unsuspendUpdate: () => {},
    update: () => {},
    setBoundingBox: () => {},
  };
  return { board, made, events };
}

const draw = (code: string) => {
  const found = recorder();
  runBoardScript(code, found.board, { text: 'ink' });
  return found;
};

describe('lesson board code of v4.9.22', () => {
  it('draws the board of the manual', () => {
    const { made } = draw(`board.suspendUpdate();
      const A = board.create('point', [-2, 1], {name:'A'});
      const B = board.create('point', [ 2, 1], {name:'B'});
      board.create('line', [A, B], {strokeColor:'#5ecbff', strokeWidth:2});
      board.unsuspendUpdate();`);
    expect(made.map((item) => item.type)).toEqual(['point', 'point', 'line']);
    expect(made[0].parents).toEqual([-2, 1]);
    expect(made[0].attributes).toMatchObject({ name: 'A', label: { color: 'ink' } });
    // The line is given the two points JSXGraph made, not copies.
    expect((made[2].parents[0] as { X(): number }).X()).toBe(2);
  });

  it('gives JSXGraph functions it can call later, and reads elements from them', () => {
    const { made } = draw(`const P = board.create('point', [1, 1]);
      const f = x => x * x;
      board.create('functiongraph', [f, -5, 5]);
      board.create('text', [-4, 4, function () { return 'x = ' + P.X().toFixed(1); }]);
      board.create('text', [0, 0, '<value>1</value>']);`);
    // A parametric curve, because functiongraph hands JSXGraph's parser a string itself (ADR-0021).
    expect(made[1].type).toBe('curve');
    expect((made[1].parents[1] as (x: number) => number)(3)).toBe(9);
    expect((made[2].parents[2] as () => string)()).toBe('x = 2.0');
    expect((made[3].parents[2] as () => string)()).toBe('<value>1</value>');
  });

  it('reads a formula written as text without handing it to JSXGraph', () => {
    const { made } = draw(`board.create('functiongraph', ['x^2 + sin(x)', -1, 1]);`);
    expect((made[0].parents[1] as (x: number) => number)(2)).toBeCloseTo(4 + Math.sin(2));
  });

  it('runs event handlers, and a handler that fails does not break the board', () => {
    const { events } = draw(`let n = 0; const P = board.create('point', [0, 0]);
      P.on('drag', () => { n += 1; board.create('point', [n, 0]); });
      board.on('update', () => { missing(); });`);
    expect(events.map(([name]) => name)).toEqual(['drag', 'update']);
    events.forEach(([, fn]) => expect(() => fn()).not.toThrow());
  });

  it('keeps the kind of a Riemann sum from JSXGraph\'s parser, which would evaluate it', () => {
    const { made } = draw("board.create('riemannsum', [x => x, 5, 'middle', 0, 2]);");
    expect((made[0].parents[2] as () => string)()).toBe('middle');
  });

  it('accepts a board the script starts itself', () => {
    expect(draw(`const board = JXG.JSXGraph.initBoard(el, {boundingbox:[-2,2,2,-2], axis:true}); board.create('circle', [[0,0], 1]);`).made).toHaveLength(1);
  });

  it.each([
    `board.create('image', ["https://example.org/a.png", [0,0], [1,1]])`,
    `board.create('button', [0, 0, 'go', 'alert(1)'])`,
    `board.create('point', ['1+1', 0])`,
    `board.create('point', [0, 0]).elementClass`,
    `board.containerObj.innerHTML = 'x'`,
    `JXG.JSXGraph.freeBoard(board)`,
    `window.location = "https://example.org"`,
    `for (;;) {}`,
  ])('refuses %s', (code) => expect(() => draw(code)).toThrow());
});

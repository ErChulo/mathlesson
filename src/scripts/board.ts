// A lesson's board code, v4.9.22's <script type="text/jsxgraph">. The code is read and carried out
// here (ADR-0032). It reaches JSXGraph only through this file, which hands it no string that
// JSXGraph would evaluate (ADR-0021).
import { Closure, Interpreter } from './interpret';
import { guarded, syntax } from './run';
import { Host, isRecord, Native, TableScriptError, toText, unsupported, type Record_ } from './values';

/** What a script asks of a JSXGraph board. */
export type ScriptBoard = {
  create(type: string, parents: unknown[], attributes?: Record<string, unknown>): unknown;
  on(event: string, handler: (...args: unknown[]) => void): void;
  suspendUpdate(): void;
  unsuspendUpdate(): void;
  update(): void;
  setBoundingBox(box: number[]): void;
};

// Geometry only: an image loads an address, and a button or input takes code as text.
const TYPES = new Set([
  'angle', 'arc', 'arrow', 'axis', 'bisector', 'circle', 'circumcenter', 'circumcircle', 'conic', 'curve', 'derivative', 'ellipse', 'functiongraph',
  'glider', 'grid', 'hyperbola', 'incenter', 'incircle', 'inequality', 'integral', 'intersection', 'line', 'midpoint', 'mirrorelement', 'mirrorpoint',
  'nonreflexangle', 'normal', 'orthogonalprojection', 'otherintersection', 'parabola', 'parallel', 'perpendicular', 'perpendicularsegment', 'point',
  'polygon', 'reflection', 'reflexangle', 'regularpolygon', 'riemannsum', 'sector', 'segment', 'slider', 'tangent', 'text', 'ticks',
]);
const RIEMANN = ['left', 'right', 'middle', 'lower', 'upper', 'random', 'trapezoidal', 'simpson'];
const METHODS = ['X', 'Y', 'Z', 'Value', 'Slope', 'Radius', 'Area', 'Perimeter', 'L', 'Dist', 'getName'];
/** Attributes that run a parser, set HTML or name a place on the page. */
const DROPPED = new Set(['display', 'parse', 'useMathJax', 'useKatex', 'useASCIIMathML', 'cssClass', 'highlightCssClass', 'href', 'url', 'id']);
const MATH = ['abs', 'acos', 'asin', 'atan', 'atan2', 'ceil', 'cos', 'exp', 'floor', 'log', 'log10', 'max', 'min', 'pow', 'round', 'sin', 'sqrt', 'tan'] as const;
const MAX_ELEMENTS = 500;

type Element = Record<string, unknown>;

export function runBoardScript(code: string, board: ScriptBoard, colors: { text: string }): void {
  guarded(() => {
    const byName = new Map<string, Element>();
    let made = 0;
    const run: Interpreter = new Interpreter(extras());

    /** A formula written as text, such as 'x^2', read as a function of x. */
    function formula(text: string) {
      const source = text.replace(/\^/g, '**').replace(/-\s*([\w.]+)\s*\*\*\s*([\w.]+)/g, '-($1**$2)');
      const [statement, ...more] = syntax(`(x) => (${source}\n)`).body;
      const fn = !more.length && statement?.type === 'ExpressionStatement' ? run.value(statement.expression) : undefined;
      if (!(fn instanceof Closure)) throw unsupported(`The formula "${text}"`);
      return run.external(fn);
    }

    function parent(value: unknown, type: string, depth = 0): unknown {
      if (depth > 4) throw unsupported('A value nested this deeply');
      if (typeof value === 'number' || typeof value === 'boolean') return value;
      if (value instanceof Closure) return run.external(value);
      if (value instanceof Host && value.target) return value.target;
      if (Array.isArray(value)) return value.map((item) => parent(item, type, depth + 1));
      if (typeof value === 'string') {
        if (type === 'functiongraph' || type === 'curve') return formula(value);
        // As a string, JSXGraph would hand it to its parser, which evaluates it (ADR-0021).
        if (type === 'riemannsum' && RIEMANN.includes(value)) return () => value;
        const named = byName.get(value);
        if (named) return named;
        throw unsupported(`The text "${value}" in place of a number or an element`);
      }
      throw unsupported('This value in a board element');
    }

    function attribute(value: unknown, depth = 0): unknown {
      if (depth > 4) return undefined;
      if (value instanceof Closure) return run.external(value);
      if (value instanceof Host) return value.target;
      if (Array.isArray(value)) return value.slice(0, 100).map((item) => attribute(item, depth + 1));
      if (isRecord(value)) {
        return Object.fromEntries(Object.entries(value).flatMap(([key, item]) => (DROPPED.has(key) ? [] : [[key, attribute(item, depth + 1)]])));
      }
      return value;
    }

    /** The text of a text element is given as a function, which JSXGraph shows as it is. */
    function content(value: unknown) {
      if (value instanceof Closure) return run.external(value);
      const fixed = toText(value);
      return () => fixed;
    }

    function create([type, parents, attributes]: unknown[]) {
      const kind = toText(type).toLowerCase();
      if (!TYPES.has(kind)) throw unsupported(`A "${kind}" element`);
      if (!Array.isArray(parents)) throw unsupported('An element without a list of what it is made from');
      if ((made += 1) > MAX_ELEMENTS) throw new TableScriptError('The script makes too many elements.');
      const options = (isRecord(attributes) ? attribute(attributes) : {}) as Record_;
      options.label = { color: colors.text, ...(options.label as object | undefined) };
      let given: unknown[];
      let as = kind;
      if (kind === 'text') {
        options.color ??= colors.text;
        given = [...parents.slice(0, -1).map((item) => parent(item, kind)), content(parents.at(-1))];
      } else given = parents.map((item) => parent(item, kind));
      if (kind === 'functiongraph') {
        // JSXGraph's own functiongraph hands its parser the string 'x' (ADR-0021).
        const [f, from = -10, to = 10] = given;
        as = 'curve';
        given = [(t: number) => t, f, from, to];
      }
      const element = board.create(as, given, { ...options }) as Element;
      if (typeof options.name === 'string') byName.set(options.name, element);
      return wrap(element);
    }

    function handler(args: unknown[]): [string, (...values: unknown[]) => void] {
      const [event, fn] = args;
      if (!(fn instanceof Closure)) throw unsupported('An event handler that is not a function');
      const call = run.external(fn);
      return [toText(event), () => void call()];
    }

    function wrap(element: Element): Host {
      const method = (name: string) => element[name] as (...args: unknown[]) => unknown;
      return new Host((name) => {
        if (name === 'name') return toText(element.name ?? '');
        if (typeof element[name] !== 'function') return undefined;
        if (METHODS.includes(name)) {
          return new Native((args) => method(name).apply(element, args.map((arg) => (arg instanceof Host ? arg.target : Number(arg)))));
        }
        if (name === 'on') return new Native((args) => void method(name).apply(element, handler(args)));
        if (name === 'setAttribute') return new Native(([options]) => void method(name).call(element, attribute(options) as object));
        if (name === 'setText') return new Native(([text]) => void method(name).call(element, content(text)));
        if (name === 'moveTo') return new Native(([to, time]) => void method(name).call(element, parent(to, 'point'), time === undefined ? undefined : Number(time)));
        return undefined;
      }, element);
    }

    function extras(): Array<[string, unknown]> {
      const methods: Record<string, unknown> = {
        create: new Native(create),
        on: new Native((args) => board.on(...handler(args))),
        suspendUpdate: new Native(() => board.suspendUpdate()),
        unsuspendUpdate: new Native(() => board.unsuspendUpdate()),
        update: new Native(() => board.update()),
        setBoundingBox: new Native(([box]) => board.setBoundingBox((Array.isArray(box) ? box : []).map(Number))),
      };
      const script = new Host((name) => (Object.hasOwn(methods, name) ? methods[name] : undefined));
      // Some lessons start the board themselves. It is the same board, moved to their bounding box.
      const initBoard = new Native(([, options]) => {
        const box = isRecord(options) ? options.boundingbox : undefined;
        if (Array.isArray(box) && box.length === 4) board.setBoundingBox(box.map(Number));
        return script;
      });
      const engine = new Host((name) => (name === 'initBoard' ? initBoard : undefined));
      const element = new Host(() => undefined);
      return [
        ['board', script],
        ['JXG', new Host((name) => (name === 'JSXGraph' ? engine : undefined))],
        ['wrap', element],
        ['el', element],
        // Board code often calls sin(x) without Math, as formulas do.
        ...MATH.map((name): [string, unknown] => [name, new Native((args) => (Math[name] as (...xs: number[]) => number)(...args.map(Number)))]),
      ];
    }

    run.run(syntax(code).body);
  });
}

/** Runs a board's code against nothing, to say whether it can be drawn. Functions it keeps for later are not called. */
export function checkBoardScript(code: string): void {
  const element = () => new Proxy({} as Element, { get: (_, key) => (key === 'name' ? '' : () => 0) });
  const nothing = () => {};
  runBoardScript(code, { create: element, on: nothing, suspendUpdate: nothing, unsuspendUpdate: nothing, update: nothing, setBoundingBox: nothing }, { text: '' });
}

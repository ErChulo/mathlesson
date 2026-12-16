// A surface z = f(x, y) as SVG polygons, painted back to front, with contour lines, numbered axes,
// zoom and the values under the pointer. The shipped Plotly bundle has no surface trace (ADR-0017,
// ADR-0022).
import { Fragment, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';

type View = { turn: number; tilt: number };
type Point = [number, number, number];
type Range = [number, number];

/** Heights are drawn between -TALL and TALL. */
const TALL = 0.6;
const LEVELS = [-4, -3, -2, -1, 0, 1, 2, 3, 4].map((n) => (n * TALL) / 5);

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
const tidy = (value: number) => String(Number(value.toFixed(2)));

/** Screen x and y, and depth (larger is farther away). */
function project([x, y, z]: Point, { turn, tilt }: View): Point {
  const across = x * Math.cos(turn) - y * Math.sin(turn);
  const away = x * Math.sin(turn) + y * Math.cos(turn);
  return [across, -(away * Math.sin(tilt) + z * Math.cos(tilt)), away * Math.cos(tilt) - z * Math.sin(tilt)];
}

const spot = ([x, y]: Point) => `${x.toFixed(3)},${y.toFixed(3)}`;

/** Where the height `level` crosses one cell, as pairs of ends. */
function crossings(corners: Point[], level: number): Point[] {
  const ends: Point[] = [];
  corners.forEach((from, i) => {
    const to = corners[(i + 1) % corners.length]!;
    if (from[2] < level === to[2] < level) return;
    const part = (level - from[2]) / (to[2] - from[2]);
    ends.push([from[0] + (to[0] - from[0]) * part, from[1] + (to[1] - from[1]) * part, level]);
  });
  return ends;
}

type Props = {
  /** `heights[row][column]` over xrange by yrange; values that are not numbers are drawn at 0. */
  heights: number[][];
  xrange: Range;
  yrange: Range;
  label: string;
};

export function Surface({ heights, xrange, yrange, label }: Props) {
  const [view, setView] = useState<View>({ turn: -0.7, tilt: 0.5 });
  const [zoom, setZoom] = useState(1);
  const [at, setAt] = useState<[number, number] | null>(null);
  const root = useRef<HTMLDivElement | null>(null);
  const fingers = useRef(new Map<number, { x: number; y: number }>());

  const finite = heights.flat().filter(Number.isFinite);
  const peak = finite.reduce((max, z) => Math.max(max, Math.abs(z)), 0) || 1;
  const last = heights.length - 1;
  const value = (range: Range, index: number) => range[0] + ((range[1] - range[0]) * index) / last;
  const point = (row: number, column: number): Point => {
    const z = heights[row]![column]!;
    return [(column / last) * 2 - 1, (row / last) * 2 - 1, Number.isFinite(z) ? (z / peak) * TALL : 0];
  };

  const faces = Array.from({ length: last * last }, (_, i) => {
    const row = Math.floor(i / last);
    const column = i % last;
    const corners = [point(row, column), point(row, column + 1), point(row + 1, column + 1), point(row + 1, column)];
    const projected = corners.map((corner) => project(corner, view));
    return {
      i,
      row,
      column,
      corners,
      points: projected.map(spot).join(' '),
      depth: projected.reduce((sum, p) => sum + p[2], 0),
      // 0 at the lowest, 1 at the highest.
      level: corners.reduce((sum, c) => sum + c[2], 0) / 4 / (2 * TALL) + 0.5,
    };
  }).sort((a, b) => b.depth - a.depth);

  // Axes run along the edges of the box that face the reader.
  const nearer = (a: Point, b: Point) => project(a, view)[2] - project(b, view)[2];
  const front = (ends: Point[]) => ends.reduce((best, one) => (nearer(one, best) < 0 ? one : best));
  const xSide = front([[0, -1, -TALL], [0, 1, -TALL]])[1];
  const ySide = front([[-1, 0, -TALL], [1, 0, -TALL]])[0];
  // The height axis stands at the leftmost corner, clear of the surface.
  const corner = ([[-1, -1, 0], [-1, 1, 0], [1, -1, 0], [1, 1, 0]] as Point[]).reduce((best, one) =>
    project(one, view)[0] < project(best, view)[0] ? one : best,
  );
  const marks = [-1, 0, 1];
  const along = (t: number, range: Range) => tidy(range[0] + ((range[1] - range[0]) * (t + 1)) / 2);
  const axes: { name: string; line: Point[]; labels: [Point, string][] }[] = [
    {
      name: 'x',
      line: [[-1, xSide, -TALL], [1, xSide, -TALL]],
      labels: [...marks.map((t): [Point, string] => [[t, xSide * 1.2, -TALL], along(t, xrange)]), [[0, xSide * 1.45, -TALL], 'x']],
    },
    {
      name: 'y',
      line: [[ySide, -1, -TALL], [ySide, 1, -TALL]],
      labels: [...marks.map((t): [Point, string] => [[ySide * 1.2, t, -TALL], along(t, yrange)]), [[ySide * 1.45, 0, -TALL], 'y']],
    },
    {
      name: 'z',
      line: [[corner[0], corner[1], -TALL], [corner[0], corner[1], TALL]],
      labels: [
        ...marks.map((t): [Point, string] => [[corner[0] * 1.2, corner[1] * 1.2, t * TALL], tidy(t * peak)]),
        [[corner[0] * 1.2, corner[1] * 1.2, TALL + 0.2], 'z'],
      ],
    },
  ];

  const rotate = (turn: number, tilt: number) => setView((v) => ({ turn: v.turn + turn, tilt: clamp(v.tilt + tilt, 0, Math.PI / 2) }));
  const scale = (by: number) => setZoom((z) => clamp(z * by, 0.5, 4));

  // React's wheel listener is passive, so it cannot keep the page from scrolling.
  useEffect(() => {
    const box = root.current!;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      scale(event.deltaY < 0 ? 1.1 : 1 / 1.1);
    };
    box.addEventListener('wheel', onWheel, { passive: false });
    return () => box.removeEventListener('wheel', onWheel);
  }, []);

  function onKeyDown(event: KeyboardEvent) {
    const move: Record<string, () => void> = {
      ArrowLeft: () => rotate(-0.15, 0),
      ArrowRight: () => rotate(0.15, 0),
      ArrowUp: () => rotate(0, 0.1),
      ArrowDown: () => rotate(0, -0.1),
      '+': () => scale(1.25),
      '=': () => scale(1.25),
      '-': () => scale(1 / 1.25),
      '0': () => setZoom(1),
    };
    if (event.ctrlKey || event.metaKey || !move[event.key]) return;
    event.preventDefault();
    move[event.key]!();
  }

  /** One finger turns; two fingers apart or together zoom. */
  function onPointerMove(event: PointerEvent) {
    const from = fingers.current.get(event.pointerId);
    if (!from) return;
    const to = { x: event.clientX, y: event.clientY };
    const other = [...fingers.current].find(([id]) => id !== event.pointerId)?.[1];
    if (other) {
      const before = Math.hypot(from.x - other.x, from.y - other.y);
      if (before) scale(Math.hypot(to.x - other.x, to.y - other.y) / before);
    } else rotate((to.x - from.x) * 0.01, (to.y - from.y) * 0.01);
    fingers.current.set(event.pointerId, to);
  }

  const lift = (event: PointerEvent) => fingers.current.delete(event.pointerId);
  const chosen = at && project(point(...at), view);

  return (
    <>
      <div
        ref={root}
        className="surface"
        role="group"
        aria-label={`${label}. Drag, or use the arrow keys, to rotate. Scroll, pinch, or press plus or minus to zoom.`}
        tabIndex={0}
        onKeyDown={onKeyDown}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture?.(event.pointerId);
          fingers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
        }}
        onPointerMove={onPointerMove}
        onPointerUp={lift}
        onPointerCancel={lift}
        onPointerLeave={() => setAt(null)}
      >
        <svg viewBox={[-1.8, -1.35, 3.6, 2.7].map((side) => side / zoom).join(' ')} aria-hidden="true">
          {faces.map((face) => (
            <Fragment key={face.i}>
              <polygon
                data-at={`${face.row},${face.column}`}
                points={face.points}
                style={{ fill: `color-mix(in srgb, var(--color-accent) ${Math.round(face.level * 100)}%, var(--color-surface))` }}
                onPointerOver={() => setAt([face.row, face.column])}
              />
              {/* Drawn with its cell, so that nearer cells hide it. */}
              {LEVELS.map((level) => {
                const ends = crossings(face.corners, level).map((end) => project(end, view));
                return ends.length < 2 ? null : (
                  <path key={level} className="surface-contour" d={ends.map((end, i) => `${i % 2 ? 'L' : 'M'}${spot(end)}`).join('')} />
                );
              })}
            </Fragment>
          ))}
          {axes.map(({ name, line, labels }) => (
            <g key={name} data-axis={name} className="surface-axis">
              <polyline points={line.map((end) => spot(project(end, view))).join(' ')} />
              {labels.map(([where, text], i) => {
                const [x, y] = project(where, view);
                return (
                  <text key={i} x={x.toFixed(3)} y={y.toFixed(3)}>
                    {text}
                  </text>
                );
              })}
            </g>
          ))}
          {chosen ? <circle className="surface-point" cx={chosen[0]} cy={chosen[1]} r={0.03 / zoom} /> : null}
        </svg>
      </div>
      {/* The line is kept when empty, so that pointing does not move what follows. */}
      <p className="surface-scale">
        {at ? `x = ${tidy(value(xrange, at[1]))}, y = ${tidy(value(yrange, at[0]))}, z = ${tidy(heights[at[0]]![at[1]]!)}` : '\u00a0'}
      </p>
    </>
  );
}

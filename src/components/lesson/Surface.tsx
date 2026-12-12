// A surface z = f(x, y) as SVG polygons, painted back to front. The shipped Plotly bundle has no
// surface trace (ADR-0017, ADR-0022).
import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';

const STEPS = 30;
type View = { turn: number; tilt: number };
type Point = [number, number, number];

const clampTilt = (tilt: number) => Math.min(Math.PI / 2, Math.max(0, tilt));

/** Screen x and y, and depth (larger is farther away). */
function project([x, y, z]: Point, { turn, tilt }: View): Point {
  const across = x * Math.cos(turn) - y * Math.sin(turn);
  const away = x * Math.sin(turn) + y * Math.cos(turn);
  return [across, -(away * Math.sin(tilt) + z * Math.cos(tilt)), away * Math.cos(tilt) - z * Math.sin(tilt)];
}

/** `heights[row][column]` over the unit square; values that are not numbers are drawn at 0. */
export function Surface({ heights, label }: { heights: number[][]; label: string }) {
  const [view, setView] = useState<View>({ turn: -0.7, tilt: 0.5 });
  const drag = useRef<{ x: number; y: number } | null>(null);
  const finite = heights.flat().filter(Number.isFinite);
  const peak = finite.reduce((max, z) => Math.max(max, Math.abs(z)), 0) || 1;
  const last = heights.length - 1;
  const point = (row: number, column: number): Point => {
    const z = heights[row][column];
    return [(column / last) * 2 - 1, (row / last) * 2 - 1, Number.isFinite(z) ? (z / peak) * 0.6 : 0];
  };
  const faces = Array.from({ length: last * last }, (_, i) => {
    const row = Math.floor(i / last);
    const column = i % last;
    const corners = [point(row, column), point(row, column + 1), point(row + 1, column + 1), point(row + 1, column)];
    const projected = corners.map((corner) => project(corner, view));
    return {
      i,
      points: projected.map(([x, y]) => `${x.toFixed(3)},${y.toFixed(3)}`).join(' '),
      depth: projected.reduce((sum, p) => sum + p[2], 0),
      // 0 at the lowest, 1 at the highest.
      level: corners.reduce((sum, c) => sum + c[2], 0) / 4 / 1.2 + 0.5,
    };
  }).sort((a, b) => b.depth - a.depth);

  const rotate = (turn: number, tilt: number) => setView((v) => ({ turn: v.turn + turn, tilt: clampTilt(v.tilt + tilt) }));

  function onKeyDown(event: KeyboardEvent) {
    const move: Record<string, [number, number]> = { ArrowLeft: [-0.15, 0], ArrowRight: [0.15, 0], ArrowUp: [0, 0.1], ArrowDown: [0, -0.1] };
    if (!move[event.key]) return;
    event.preventDefault();
    rotate(...move[event.key]);
  }

  function onPointerMove(event: PointerEvent) {
    if (!drag.current) return;
    rotate((event.clientX - drag.current.x) * 0.01, (event.clientY - drag.current.y) * 0.01);
    drag.current = { x: event.clientX, y: event.clientY };
  }

  return (
    <div
      className="surface"
      role="group"
      aria-label={`${label}. Drag, or use the arrow keys, to rotate.`}
      tabIndex={0}
      onKeyDown={onKeyDown}
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture?.(event.pointerId);
        drag.current = { x: event.clientX, y: event.clientY };
      }}
      onPointerMove={onPointerMove}
      onPointerUp={() => (drag.current = null)}
      onPointerCancel={() => (drag.current = null)}
    >
      <svg viewBox="-1.5 -1.2 3 2.4" aria-hidden="true">
        {faces.map((face) => (
          <polygon
            key={face.i}
            points={face.points}
            style={{ fill: `color-mix(in srgb, var(--color-accent) ${Math.round(face.level * 100)}%, var(--color-surface))` }}
          />
        ))}
      </svg>
    </div>
  );
}

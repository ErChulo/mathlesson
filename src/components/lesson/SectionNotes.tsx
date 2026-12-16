import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';

/** What always shows of a tucked-away page, in pixels (--layout-strip). */
const STRIP = 56;
/** A drag that ends this close to a strip goes all the way, so a page is usable or tucked away. */
const SNAP = 90;
/** The lesson's share of two pages. */
const SHARE = 1.25 / 2.25;
/** Narrower than this the notes are a sheet pulled up from the bottom. */
const TWO_PAGES = 860;

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

type Props = {
  text: string;
  onChange: (text: string) => void;
  /** Where the divider was left, as a share of the width. Undefined: where it starts. */
  position?: number;
  onPosition: (position: number | undefined) => void;
};

/**
 * The section's notes, on a page that lies over the lesson (ADR-0034). Dragging its edge covers or
 * uncovers: neither page is ever narrower than it starts, so covered content does not reflow.
 */
export default function SectionNotes({ text, onChange, position, onPosition }: Props) {
  const root = useRef<HTMLDivElement | null>(null);
  const field = useRef<HTMLTextAreaElement | null>(null);
  const drag = useRef<{ y: number; height: number; moved: boolean } | null>(null);
  const [box, setBox] = useState({ width: 0, left: 0, right: 0 });
  /** A position shown but not stored: during a drag, or to uncover what has focus. */
  const [peek, setPeek] = useState<number | null>(null);
  const [raised, setRaised] = useState(STRIP);
  // "My notes" opens and closes (v4.9.22). It starts open: the page is there to be written on.
  const [open, setOpen] = useState(true);

  const host = () => root.current?.closest<HTMLElement>('.content') ?? null;
  const two = box.width >= TWO_PAGES;
  const { width } = box;
  const start = width * SHARE;
  const stored = position !== undefined && position > 0 && position < 1 ? position * width : start;
  const edge = clamp(peek ?? stored, STRIP, width - STRIP);
  const tallest = window.innerHeight - STRIP;
  const height = clamp(raised, STRIP, tallest);
  const half = Math.round(window.innerHeight * 0.55);

  useLayoutEffect(() => {
    const page = host();
    if (!page) return undefined;
    const measure = () => {
      const rect = page.getBoundingClientRect();
      const next = { width: page.clientWidth, left: rect.left, right: Math.max(0, document.documentElement.clientWidth - rect.right) };
      setBox((current) => (current.width === next.width && current.left === next.left && current.right === next.right ? current : next));
    };
    measure();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    observer?.observe(page);
    window.addEventListener('resize', measure);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, []);

  useLayoutEffect(() => {
    const page = host();
    if (!page) return undefined;
    const values: Record<string, number> = two
      ? { '--spread-edge': edge, '--spread-rest': start, '--spread-total': width }
      : { '--sheet-height': height, '--sheet-left': box.left, '--sheet-right': box.right };
    page.classList.add(two ? 'spread' : 'sheeted');
    for (const [name, value] of Object.entries(values)) page.style.setProperty(name, `${Math.round(value)}px`);
    return () => {
      page.classList.remove('spread', 'sheeted');
      for (const name of Object.keys(values)) page.style.removeProperty(name);
    };
  }, [two, edge, start, width, height, box.left, box.right]);

  // Focus never lands on something the notes cover.
  useEffect(() => {
    const page = host();
    if (!page || !two) return undefined;
    const uncover = (event: FocusEvent) => {
      const target = event.target as HTMLElement;
      if (root.current?.contains(target)) return;
      const right = target.getBoundingClientRect().right - page.getBoundingClientRect().left + STRIP / 2;
      if (right > edge) setPeek(Math.min(right, width - STRIP));
    };
    page.addEventListener('focusin', uncover);
    return () => page.removeEventListener('focusin', uncover);
  }, [two, edge, width]);

  function keep(next: number | undefined) {
    setPeek(null);
    onPosition(next === undefined ? undefined : Number((next / width).toFixed(3)));
  }

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    event.preventDefault();
    event.currentTarget.setPointerCapture?.(event.pointerId);
    drag.current = { y: event.clientY, height, moved: false };
  }

  function onPointerMove(event: PointerEvent) {
    const from = drag.current;
    if (!from) return;
    if (two) {
      from.moved = true;
      setPeek(clamp(event.clientX - (host()?.getBoundingClientRect().left ?? 0), STRIP, width - STRIP));
    } else {
      if (Math.abs(event.clientY - from.y) > 6) from.moved = true;
      setRaised(from.height + from.y - event.clientY);
    }
  }

  function onPointerUp() {
    const from = drag.current;
    drag.current = null;
    if (!from) return;
    if (!two) {
      if (!from.moved) setRaised(height > STRIP + 4 ? STRIP : half);
    } else if (from.moved) {
      keep(edge < STRIP + SNAP ? STRIP : edge > width - STRIP - SNAP ? width - STRIP : edge);
    }
  }

  function onKeyDown(event: KeyboardEvent) {
    if (two) {
      if (event.key === 'Enter') keep(undefined);
      else if (event.key === 'ArrowLeft') keep(clamp(edge - 40, STRIP, width - STRIP));
      else if (event.key === 'ArrowRight') keep(clamp(edge + 40, STRIP, width - STRIP));
      else if (event.key === 'Home') keep(STRIP);
      else if (event.key === 'End') keep(width - STRIP);
      else return;
    } else if (event.key === 'Enter') setRaised(height > STRIP + 4 ? STRIP : half);
    else if (event.key === 'ArrowUp') setRaised(height + 60);
    else if (event.key === 'ArrowDown') setRaised(height - 60);
    else if (event.key === 'Home') setRaised(STRIP);
    else if (event.key === 'End') setRaised(tallest);
    else return;
    event.preventDefault();
  }

  function onNotesFocus() {
    if (two) {
      if (edge > start) setPeek(start);
    } else if (height < half) setRaised(half);
  }

  const percent = (value: number) => Math.round((value / (two ? width || 1 : window.innerHeight)) * 100);

  return (
    <div ref={root} className="notes-overlay">
      {two && edge < STRIP + 1.5 ? (
        <button data-tip="show-lesson" type="button" className="sheet-tab lesson-tab" onClick={() => keep(undefined)}>
          <span>Show lesson</span>
        </button>
      ) : null}
      <div
        className="sheet-edge"
        data-tip="sheet-edge"
        role="separator"
        tabIndex={0}
        aria-orientation={two ? 'vertical' : 'horizontal'}
        aria-label={two ? 'Lesson and notes divider' : 'My notes sheet'}
        aria-valuenow={percent(two ? edge : height)}
        aria-valuemin={percent(STRIP)}
        aria-valuemax={percent(two ? width - STRIP : tallest)}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onDoubleClick={() => two && keep(undefined)}
        onKeyDown={onKeyDown}
      >
        <span className="sheet-grip" aria-hidden="true" />
        <span className="sheet-word" aria-hidden="true">
          My notes
        </span>
      </div>
      {two && edge > width - STRIP - 1.5 ? (
        <button data-tip="show-notes" type="button" className="sheet-tab notes-tab" onClick={() => keep(undefined)}>
          <span>Show notes</span>
        </button>
      ) : null}
      <section className="notes-sheet" aria-label="Section notes" onFocus={onNotesFocus}>
        <div className="notes-page">
          <p className="field-label">
            {two ? (
              <button data-tip="toggle-notes" type="button" className="notes-toggle" aria-expanded={open} onClick={() => setOpen(!open)}>
                My notes
              </button>
            ) : (
              'My notes'
            )}
          </p>
          {two && !open ? null : (
            <>
            <textarea
              ref={field}
              aria-label="My notes"
              className="section-notes"
              placeholder="Write your notes here — plain text, LaTeX preserved."
              value={text}
              onChange={(event) => onChange(event.target.value)}
            />
            <div className="notes-meta">
              <span>{text.length ? `${text.length} chars` : 'Start typing to save automatically'}</span>
              <button
                data-tip="clear-notes"
                type="button"
                aria-label="Clear notes"
                onClick={() => {
                  if (text.trim() && window.confirm('Clear notes for this section?')) onChange('');
                }}
              >
                Clear
              </button>
            </div>
            </>
          )}
        </div>
      </section>
    </div>
  );
}

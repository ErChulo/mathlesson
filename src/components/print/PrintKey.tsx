// Ctrl+P prints the whole lesson (v4.9.22), not only the section on screen. Charts and diagrams
// are drawn after the page, so the lesson is laid out first and the dialog opens when it is quiet.
// The browser's own Print menu cannot be delayed like this, and prints what is on screen.
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { Lesson } from '../../lessons/types';
import { onPaper, PrintView } from './PrintView';

type Props = { lessonKey: string; lesson: Lesson; figuresKey: string; theme: 'light' | 'dark' };

const QUIET_MS = 800;
const LONGEST_MS = 15_000;
/** Places a chart, diagram or board has yet to fill. */
const EMPTY = '.ml-slot:empty, .plotly-frame:empty, .plotly-frame > div:empty, .exploration-plot:empty, .jxgbox:empty, .mermaid-block > [role="group"]:empty';

export default function PrintKey({ lessonKey, lesson, figuresKey, theme }: Props) {
  // The lesson asked for; choosing another gives the job up.
  const [asked, setAsked] = useState<string | null>(null);
  const open = asked === lessonKey;
  const boxRef = useRef<HTMLDivElement | null>(null);
  const themeRef = useRef(theme);

  useEffect(() => {
    themeRef.current = theme;
  }, [theme]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setAsked(null);
      if (event.key.toLowerCase() !== 'p' || !(event.ctrlKey || event.metaKey) || event.shiftKey || event.altKey) return;
      // A print view already on screen is the whole lesson: the browser can print it.
      if (document.querySelector('.print-view')) return;
      event.preventDefault();
      // Before the view draws: charts take their colors from the theme on <html>.
      onPaper(true, themeRef.current);
      setAsked(lessonKey);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lessonKey]);

  useEffect(() => {
    const box = boxRef.current;
    if (!open || !box) return undefined;
    const root = document.documentElement;
    root.classList.add('printing-all');
    const started = Date.now();
    let timer = 0;
    const wait = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        if (box.querySelector(EMPTY) && Date.now() - started < LONGEST_MS) wait();
        else window.print();
      }, QUIET_MS);
    };
    const changes = new MutationObserver(wait);
    changes.observe(box, { childList: true, subtree: true });
    wait();
    const done = () => setAsked(null);
    window.addEventListener('afterprint', done);
    return () => {
      window.clearTimeout(timer);
      changes.disconnect();
      window.removeEventListener('afterprint', done);
      root.classList.remove('printing-all');
      onPaper(false, themeRef.current);
    };
  }, [open]);

  if (!open) return null;
  return createPortal(
    <div ref={boxRef} className="print-all">
      <p role="status" className="no-print">
        Preparing the whole lesson to print. Press Escape to cancel.
      </p>
      <PrintView lesson={lesson} figuresKey={figuresKey} />
    </div>,
    document.getElementById('content') ?? document.body,
  );
}

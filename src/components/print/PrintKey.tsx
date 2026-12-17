// Printing the whole lesson (v4.9.22), not only the section on screen. Charts and diagrams are
// drawn after the page, so with Ctrl+P the lesson is laid out first and the dialog opens when it is
// quiet. The browser's Print menu cannot be delayed: it gives one `beforeprint` event, and all that
// was made ready beforehand (preparePrint.ts) is drawn within it.
import { useEffect, useRef, useState } from 'react';
import { createPortal, flushSync } from 'react-dom';
import type { Lesson } from '../../lessons/types';
import { preparePrint } from './preparePrint';
import { onPaper, PrintView } from './PrintView';

type Props = { lessonKey: string; lesson: Lesson; figuresKey: string; theme: 'light' | 'dark' };

const PREPARE_AFTER_MS = 1500;
const QUIET_MS = 800;
const LONGEST_MS = 15_000;
/** Places a chart, diagram or board has yet to fill. */
const EMPTY = '.ml-slot:empty, .plotly-frame:empty, .plotly-frame > div:empty, .exploration-plot:empty, .jxgbox:empty, .mermaid-block > [role="group"]:empty';

export default function PrintKey({ lessonKey, lesson, figuresKey, theme }: Props) {
  // The lesson asked for; choosing another gives the job up. `menu`: the browser is printing now.
  const [asked, setAsked] = useState<{ lessonKey: string; menu: boolean } | null>(null);
  const open = asked?.lessonKey === lessonKey;
  const menu = open && asked.menu;
  const boxRef = useRef<HTMLDivElement | null>(null);
  const themeRef = useRef(theme);

  useEffect(() => {
    themeRef.current = theme;
  }, [theme]);

  useEffect(() => {
    // Before the view draws: charts take their width from the page and their colors from <html>.
    function lay(menu: boolean) {
      onPaper(true, themeRef.current);
      document.documentElement.classList.add('printing-all');
      setAsked({ lessonKey, menu });
    }
    function onBeforePrint() {
      // A print view already on screen is what gets printed.
      if (!document.querySelector('.print-view')) flushSync(() => lay(true));
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setAsked(null);
      if (event.key.toLowerCase() !== 'p' || !(event.ctrlKey || event.metaKey) || event.shiftKey || event.altKey) return;
      // A print view already on screen is the whole lesson: the browser can print it.
      if (document.querySelector('.print-view')) return;
      event.preventDefault();
      lay(false);
    }
    window.addEventListener('keydown', onKey);
    window.addEventListener('beforeprint', onBeforePrint);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('beforeprint', onBeforePrint);
    };
  }, [lessonKey]);

  // Once the page is idle: everything the Print menu will need.
  useEffect(() => {
    let cancelled = false;
    delete document.documentElement.dataset.printReady;
    const timer = window.setTimeout(() => {
      void preparePrint(lesson, figuresKey).then(
        () => {
          if (!cancelled) document.documentElement.dataset.printReady = lessonKey;
        },
        () => undefined, // What could not be made ready is drawn when it is shown.
      );
    }, PREPARE_AFTER_MS);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [lessonKey, lesson, figuresKey]);

  useEffect(() => {
    const box = boxRef.current;
    if (!open || !box) return undefined;
    const root = document.documentElement;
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
    if (!menu) {
      changes.observe(box, { childList: true, subtree: true });
      wait();
    }
    const done = () => setAsked(null);
    window.addEventListener('afterprint', done);
    return () => {
      window.clearTimeout(timer);
      changes.disconnect();
      window.removeEventListener('afterprint', done);
      root.classList.remove('printing-all');
      onPaper(false, themeRef.current);
    };
  }, [open, menu]);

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

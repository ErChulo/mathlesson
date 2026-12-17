// A table that a lesson makes with a script: an Arquero block, or one of its `tables` functions.
import { useLayoutEffect, useRef, useState } from 'react';
import { loadTables, tableNow } from '../../scripts/native';
import { typesetMath } from '../../renderers/katex/katexRuntime';
import { focusScrollers } from './scrollFocus';

type Props = { title?: string; code: string; isFunction?: boolean };
type Built = { code: string; html: string } | { code: string; problem: string };

export default function ArqueroBlock({ code, isFunction, title }: Props) {
  const [built, setBuilt] = useState<Built | null>(null);
  const bodyRef = useRef<HTMLDivElement | null>(null);

  // A layout effect, so that a table is there at once when Arquero already is (the Print menu).
  useLayoutEffect(() => {
    let current = true;
    const build = () => {
      if (!current) return;
      try {
        setBuilt({ code, html: tableNow(code, Boolean(isFunction)) });
      } catch (cause) {
        setBuilt({ code, problem: `Arquero table: ${(cause as Error).message}` });
      }
    };
    if (!code.trim()) setBuilt({ code, problem: 'No Arquero code supplied.' });
    else if (loadTables.now()) build();
    else loadTables().then(build, (cause: Error) => current && setBuilt({ code, problem: `Arquero table: ${cause.message}` }));
    return () => {
      current = false;
    };
  }, [code, isFunction]);

  const shown = built?.code === code ? built : null;

  useLayoutEffect(() => {
    const body = bodyRef.current;
    if (!body || !shown || !('html' in shown)) return;
    // As written, the way v4.9.22 put it in the page: the script's author owns the markup.
    body.replaceChildren(body.ownerDocument.createRange().createContextualFragment(shown.html));
    body.querySelectorAll('table').forEach((table) => {
      const scroller = body.ownerDocument.createElement('div');
      scroller.className = 'table-scroll';
      table.replaceWith(scroller);
      scroller.append(table);
    });
    typesetMath(body);
    focusScrollers(body);
  }, [shown]);

  return (
    <figure className="aq-block">
      {title ? <figcaption className="aq-header">{title}</figcaption> : null}
      {!shown ? (
        <p role="status">Running the script…</p>
      ) : 'html' in shown ? (
        <div ref={bodyRef} className="aq-body" />
      ) : (
        <p className="unsupported-block" role="note">
          {shown.problem}
        </p>
      )}
    </figure>
  );
}

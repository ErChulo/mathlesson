// A table that a lesson makes with a script: an Arquero block, or one of its `tables` functions.
// src/scripts reads and computes the script; what it cannot read runs in the sandbox (ADR-0037).
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { runHidden } from '../../sandbox/frame';
import { runTableFunction, runTableScript } from '../../scripts/run';
import { typesetMath } from '../../renderers/katex/katexRuntime';
import { sanitizeLessonHtml } from '../../security/sanitizeLesson';
import { focusScrollers } from './scrollFocus';

type Props = { title?: string; code: string; isFunction?: boolean };

function build({ code, isFunction }: Props): { html: string } | { problem: string } {
  if (!code.trim()) return { problem: 'No Arquero code supplied.' };
  try {
    return { html: isFunction ? runTableFunction(code) : runTableScript(code) };
  } catch (cause) {
    return { problem: `Arquero table: ${(cause as Error).message}` };
  }
}

export default function ArqueroBlock(props: Props) {
  const { code, isFunction, title } = props;
  const read = useMemo(() => build({ code, isFunction }), [code, isFunction]);
  const [ran, setRan] = useState<{ code: string; built: ReturnType<typeof build> } | null>(null);
  const needsSandbox = 'problem' in read && code.trim() !== '';
  useEffect(() => {
    if (!needsSandbox) return undefined;
    return runHidden({ kind: 'table', code, isFunction: Boolean(isFunction) }, (reply) =>
      setRan({ code, built: 'done' in reply ? { html: String(reply.done) } : { problem: `Arquero table: ${reply.error}` } }),
    );
  }, [code, isFunction, needsSandbox]);
  const built = !needsSandbox ? read : ran?.code === code ? ran.built : null;
  const bodyRef = useRef<HTMLDivElement | null>(null);

  useLayoutEffect(() => {
    const body = bodyRef.current;
    if (!body || !built || !('html' in built)) return;
    body.replaceChildren(sanitizeLessonHtml(built.html));
    body.querySelectorAll('table').forEach((table) => {
      const scroller = body.ownerDocument.createElement('div');
      scroller.className = 'table-scroll';
      table.replaceWith(scroller);
      scroller.append(table);
    });
    typesetMath(body);
    focusScrollers(body);
  }, [built]);

  return (
    <figure className="aq-block">
      {title ? <figcaption className="aq-header">{title}</figcaption> : null}
      {!built ? (
        <p role="status">Running the script…</p>
      ) : 'html' in built ? (
        <div ref={bodyRef} className="aq-body" />
      ) : (
        <p className="unsupported-block" role="note">
          {built.problem}
        </p>
      )}
    </figure>
  );
}

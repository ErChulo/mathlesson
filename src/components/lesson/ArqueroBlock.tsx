// A table that a lesson makes with a script: an Arquero block, or one of its `tables` functions.
// The script is read and computed by src/arquero, never run.
import { useLayoutEffect, useMemo, useRef } from 'react';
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
  const built = useMemo(() => build({ code, isFunction }), [code, isFunction]);
  const bodyRef = useRef<HTMLDivElement | null>(null);

  useLayoutEffect(() => {
    const body = bodyRef.current;
    if (!body || !('html' in built)) return;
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
      {'html' in built ? (
        <div ref={bodyRef} className="aq-body" />
      ) : (
        <p className="unsupported-block" role="note">
          {built.problem}
        </p>
      )}
    </figure>
  );
}

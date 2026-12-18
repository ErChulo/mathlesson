// An `act-*` element written as markup (what the Insert bar writes, and what an author stores as an
// answer), drawn by the owner's components (ADR-0039). Parsed apart from the page, then moved in.
import { useLayoutEffect, useRef } from 'react';
import { loadActuarial } from '../../renderers/actuarial/load';

export function IanMarkup({ html }: { html: string }) {
  const host = useRef<HTMLSpanElement | null>(null);
  useLayoutEffect(() => {
    const element = new DOMParser().parseFromString(`<body>${html}`, 'text/html').body.firstElementChild;
    host.current?.replaceChildren(...(element ? [document.importNode(element, true)] : []));
    void loadActuarial().catch(() => undefined);
  }, [html]);
  return <span ref={host} />;
}

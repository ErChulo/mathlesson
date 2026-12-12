import { useLayoutEffect, useRef } from 'react';

/** Plain text with delimited math. Never parsed as HTML. */
export function MathText({ text }: { text: string }) {
  const ref = useRef<HTMLSpanElement | null>(null);

  useLayoutEffect(() => {
    const element = ref.current!;
    element.textContent = text;
    if (!/[$\\]/.test(text)) return;
    void import('../../renderers/katex/katexRuntime').then(({ typesetMath }) => {
      // Typeset only what is still this text.
      if (element.textContent === text) typesetMath(element);
    });
  }, [text]);

  return <span ref={ref} />;
}

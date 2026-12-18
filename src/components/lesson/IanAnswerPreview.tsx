// What a student's entry means, drawn as notation under the math field (gate A3, ADR-0040). The field
// shows TeX, which is all MathLive can draw; the owner's components draw the symbol itself.
import { createElement, useEffect, useMemo } from 'react';
import { loadActuarial } from '../../renderers/actuarial/load';
import { parseIanTex, type IanSymbol } from '../../quiz/ian';

/** The library's words for what the model keeps short: \nthtop, \nthbottom and \overanglebracket (the roof). */
const library = (corner: string) =>
  corner.replaceAll('\\top{', '\\nthtop{').replaceAll('\\bot{', '\\nthbottom{').replaceAll('\\roof{', '\\overanglebracket{');

function drawn(symbol: IanSymbol) {
  const { principal, accent, ul, ll, ur, lr } = symbol;
  if (principal.startsWith('(')) {
    // A two-letter symbol with scripts is a macro: the element for it has no corners.
    const optional = ul ? `[${library(ll)}][${library(ul)}]` : ll ? `[${library(ll)}]` : '';
    const macro = `\\actsymb${optional}{\\twoletsymb{${principal[1]}}{${principal[2]}}}{${library(lr)}}${ur ? `[${library(ur)}]` : ''}`;
    return createElement('act-math', null, macro);
  }
  const corners = { ul, ll, ur, lr };
  const attributes = Object.fromEntries([['principal', principal], ['accent', accent], ...Object.entries(corners).map(([name, value]) => [name, library(value)])].filter(([, value]) => value));
  return createElement('act-symb', attributes);
}

export function IanAnswerPreview({ latex }: { latex: string }) {
  const symbol = useMemo(() => (latex.trim() ? parseIanTex(latex) : null), [latex]);
  useEffect(() => {
    if (symbol) void loadActuarial().catch(() => undefined);
  }, [symbol]);

  if (!latex.trim()) {
    return (
      <p className="ian-answer-preview" role="status">
        Your answer will be drawn here as notation.
      </p>
    );
  }
  if (!symbol) {
    return (
      <p className="ian-answer-preview" role="status">
        Not a symbol I can read yet.
      </p>
    );
  }
  return (
    <p className="ian-answer-preview" role="img" aria-label="Your answer as notation">
      {drawn(symbol)}
    </p>
  );
}

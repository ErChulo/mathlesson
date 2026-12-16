// A source editor with line numbers, coloring and bracket matching (CodeMirror's part in v4.9.22).
// A transparent textarea lies exactly over a colored copy of its text: the copy gives the height, so
// neither has its own scrolling to keep in step.
import { useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { highlight, matchingBracket, type Language } from '../../editor/highlight';

type Props = { label: string; language: Language; rows: number; value: string; onChange: (value: string) => void };

export function CodeArea({ label, language, rows, value, onChange }: Props) {
  const area = useRef<HTMLTextAreaElement | null>(null);
  const [cursor, setCursor] = useState<number | null>(null);
  const caret = useRef<number | null>(null);
  const pair = cursor === null ? null : matchingBracket(value, cursor);

  useLayoutEffect(() => {
    if (caret.current === null) return;
    area.current?.setSelectionRange(caret.current, caret.current);
    caret.current = null;
  }, [value]);

  function type(text: string) {
    const field = area.current!;
    // Typing through the browser keeps Undo working; jsdom and old browsers set the value instead.
    if (document.execCommand?.('insertText', false, text)) return;
    caret.current = field.selectionStart + text.length;
    onChange(value.slice(0, field.selectionStart) + text + value.slice(field.selectionEnd));
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.shiftKey || event.ctrlKey || event.metaKey || event.altKey || event.nativeEvent.isComposing) return;
    if (event.key === 'Tab') type('  ');
    else if (event.key === 'Enter') {
      const before = value.slice(0, event.currentTarget.selectionStart);
      type(`\n${/^[ \t]*/.exec(before.slice(before.lastIndexOf('\n') + 1))![0]}`);
    } else return;
    event.preventDefault();
  }

  let offset = 0;
  const lines = highlight(value, language).map((tokens, line) => {
    const parts: ReactNode[] = [];
    for (const token of tokens) {
      let from = 0;
      for (const at of pair ?? []) {
        const inside = at - offset;
        if (inside < from || inside >= token.text.length) continue;
        parts.push(piece(token.text.slice(from, inside), token.kind, parts.length));
        parts.push(piece(token.text[inside]!, 'bracket', parts.length));
        from = inside + 1;
      }
      parts.push(piece(token.text.slice(from), token.kind, parts.length));
      offset += token.text.length;
    }
    offset += 1;
    return (
      <span key={line} className="code-line">
        {parts}
        {'\n'}
      </span>
    );
  });

  return (
    <div className="code-field">
      <span>{label}</span>
      <div className="code-area">
        <div className="code-sheet" style={{ minHeight: `${rows * 1.6}em` }}>
          <pre aria-hidden="true">{lines}</pre>
          <textarea
            ref={area}
            aria-label={label}
            spellCheck={false}
            autoCapitalize="none"
            autoComplete="off"
            value={value}
            onChange={(event) => onChange(event.target.value)}
            onKeyDown={onKeyDown}
            onSelect={(event) => setCursor(event.currentTarget.selectionStart)}
            onBlur={() => setCursor(null)}
          />
        </div>
      </div>
      <small>Tab indents; Shift+Tab leaves the editor.</small>
    </div>
  );
}

function piece(text: string, kind: string, key: number): ReactNode {
  if (!text) return null;
  return kind ? (
    <span key={key} className={`tok-${kind}`}>
      {text}
    </span>
  ) : (
    text
  );
}

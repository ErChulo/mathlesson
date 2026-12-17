// The source editor of v4.9.22: CodeMirror 5, with the same options, on a plain textarea until it loads.
import { useEffect, useRef } from 'react';
import type { Editor } from 'codemirror';
import type { Language } from '../../editor/language';

type Props = { label: string; language: Language; rows: number; value: string; onChange: (value: string) => void };

export function CodeArea({ label, language, rows, value, onChange }: Props) {
  const area = useRef<HTMLTextAreaElement | null>(null);
  const editor = useRef<Editor | null>(null);
  const latest = useRef({ value, onChange });
  latest.current = { value, onChange };

  useEffect(() => {
    let cancelled = false;
    let made: (Editor & { toTextArea(): void }) | null = null;
    void import('./codeMirrorRuntime').then(({ CodeMirror }) => {
      const field = area.current;
      if (cancelled || !field) return;
      made = CodeMirror.fromTextArea(field, {
        mode: language === 'code' ? 'javascript' : 'htmlmixed',
        theme: 'material-darker',
        lineNumbers: true,
        lineWrapping: true,
        indentUnit: 2,
        tabSize: 2,
        viewportMargin: 50,
        matchBrackets: true,
      });
      made.setValue(latest.current.value);
      made.getInputField().setAttribute('aria-label', label);
      made.on('change', (cm) => {
        const text = cm.getValue();
        if (text !== latest.current.value) latest.current.onChange(text);
      });
      editor.current = made;
    });
    return () => {
      cancelled = true;
      editor.current = null;
      made?.toTextArea();
    };
  }, [label, language]);

  // A value from outside (another section, an inserted block) replaces the text; typing does not.
  useEffect(() => {
    const cm = editor.current;
    if (!cm || cm.getValue() === value) return;
    const cursor = cm.getCursor();
    cm.setValue(value);
    cm.setCursor(cursor);
  }, [value]);

  return (
    <div className="code-field">
      <span>{label}</span>
      <div className="cm-editor-caption">
        <strong>CodeMirror</strong>
        <span>{language === 'code' ? 'Code-block source' : 'HTML + LaTeX source'} · syntax highlighting on</span>
      </div>
      <textarea ref={area} aria-label={label} rows={rows} spellCheck={false} value={value} onChange={(event) => onChange(event.target.value)} />
    </div>
  );
}

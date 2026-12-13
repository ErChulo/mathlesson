import { useRef, useState } from 'react';

/** v4.9.22's "My Notes": closed until there is something in it, with a count and a Clear button. */
export default function SectionNotes({ text, onChange }: { text: string; onChange: (text: string) => void }) {
  const [open, setOpen] = useState(() => Boolean(text.trim()));
  const field = useRef<HTMLTextAreaElement | null>(null);

  return (
    <details
      className="section-notes-panel"
      open={open}
      onToggle={(event) => {
        const next = event.currentTarget.open;
        if (next && !open) field.current?.focus();
        setOpen(next);
      }}
    >
      <summary className="field-label">My notes</summary>
      <textarea
        ref={field}
        aria-label="My notes"
        className="section-notes"
        placeholder="Write your notes here — plain text, LaTeX preserved."
        rows={4}
        value={text}
        onChange={(event) => onChange(event.target.value)}
      />
      <div className="notes-meta">
        <span>{text.length ? `${text.length} chars` : 'Start typing to save automatically'}</span>
        <button
          type="button"
          aria-label="Clear notes"
          onClick={() => {
            if (text.trim() && window.confirm('Clear notes for this section?')) onChange('');
          }}
        >
          Clear
        </button>
      </div>
    </details>
  );
}

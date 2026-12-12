import type { LessonSection } from '../../lessons/types';

export default function TableOfContents({
  title,
  sections,
  visited,
  done,
  notes,
  onSelect,
}: {
  title: string;
  sections: LessonSection[];
  visited: string[];
  done: string[];
  notes: Record<string, string>;
  onSelect: (id: string) => void;
}) {
  return (
    <>
      <p className="panel-eyebrow">Table of contents</p>
      <h1>{title}</h1>
      <ol className="toc-list" aria-label={`Sections in ${title}`}>
        {sections.map((section) => (
          <li key={section.id}>
            <button type="button" className="nav-item" onClick={() => onSelect(section.id)}>
              <span>{section.label}</span>
              <span className="toc-status">
                {done.includes(section.id) ? 'Done' : visited.includes(section.id) ? 'Visited' : 'Not started'}
                {notes[section.id]?.trim() ? ' · Has notes' : ''}
              </span>
            </button>
          </li>
        ))}
      </ol>
    </>
  );
}

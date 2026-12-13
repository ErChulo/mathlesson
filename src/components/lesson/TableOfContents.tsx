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
  const completed = sections.filter((section) => done.includes(section.id)).length;
  const read = sections.filter((section) => visited.includes(section.id)).length;
  const percent = sections.length ? Math.round((completed / sections.length) * 100) : 0;

  return (
    <>
      <p className="panel-eyebrow">Table of contents</p>
      <h1>{title}</h1>
      <div className="toc-summary">
        <div className="toc-ring" role="img" aria-label={`${percent}% of sections completed`}>
          <svg viewBox="0 0 40 40" aria-hidden="true">
            <circle className="toc-ring-track" cx="20" cy="20" r="16" />
            <circle className="toc-ring-fill" cx="20" cy="20" r="16" pathLength="100" strokeDasharray={`${percent} 100`} />
          </svg>
          <span aria-hidden="true">{percent}%</span>
        </div>
        <p>{`${read} of ${sections.length} sections read · ${completed} completed`}</p>
      </div>
      <ol className="toc-list" aria-label={`Sections in ${title}`}>
        {sections.map((section, index) => (
          <li key={section.id}>
            <button type="button" className="nav-item" onClick={() => onSelect(section.id)}>
              <span>
                <small className="toc-number">{`Section ${index + 1} of ${sections.length}`}</small>
                {section.label}
              </span>
              <span className="toc-status">
                {done.includes(section.id) ? 'Completed' : visited.includes(section.id) ? 'Visited' : 'Not started'}
                {notes[section.id]?.trim() ? ' · Has notes' : ''}
              </span>
            </button>
          </li>
        ))}
      </ol>
    </>
  );
}

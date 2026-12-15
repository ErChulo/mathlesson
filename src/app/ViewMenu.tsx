import { useEffect, useRef, useState, type FocusEvent, type KeyboardEvent } from 'react';
import type { LayoutState, SidebarMode } from './persistence';

const sidebarModes: Array<{ mode: SidebarMode; label: string }> = [
  { mode: 'expanded', label: 'Expanded' },
  { mode: 'collapsed', label: 'Collapsed' },
  { mode: 'hidden', label: 'Hidden' },
];

/**
 * The layout controls behind one "View" button. A disclosure, not a menu: the choices are reached
 * with Tab, and it stays open after a choice so the pressed state can be seen.
 */
export default function ViewMenu({
  layout,
  onSidebar,
  onWide,
}: {
  layout: LayoutState;
  onSidebar: (mode: SidebarMode) => void;
  onWide: () => void;
}) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement | null>(null);
  const button = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return undefined;
    const outside = (event: Event) => {
      if (!box.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open]);

  function closeOnEscape(event: KeyboardEvent) {
    if (event.key !== 'Escape' || !open) return;
    setOpen(false);
    button.current?.focus();
  }

  function closeWhenFocusLeaves(event: FocusEvent) {
    const next = event.relatedTarget;
    if (next && !box.current?.contains(next)) setOpen(false);
  }

  return (
    <div className="view-menu layout-control" ref={box} onKeyDown={closeOnEscape} onBlur={closeWhenFocusLeaves}>
      <button data-tip="view" ref={button} type="button" className="toggle" aria-expanded={open} onClick={() => setOpen((current) => !current)}>
        View
      </button>
      {open ? (
        <div className="view-panel">
          <div className="segmented" role="group" aria-label="Sidebar">
            {sidebarModes.map(({ mode, label }) => (
              <button data-tip={`sidebar-${mode}`} key={mode} type="button" className="toggle" aria-pressed={layout.sidebar === mode} onClick={() => onSidebar(mode)}>
                {label}
              </button>
            ))}
          </div>
          <button data-tip="wide" type="button" className="toggle" aria-pressed={layout.wide} onClick={onWide}>
            Wide content
          </button>
        </div>
      ) : null}
    </div>
  );
}

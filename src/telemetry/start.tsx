// Loaded after the app (main.tsx), in the app only: not in a student copy or a slide deck.
import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Dashboard } from './Dashboard';
import { createRecorder, type Recorder } from './uxStats';

const CONTROL = 'button, select, input, textarea, a[href], summary, math-field';
const OWN = '.ux-root';

/** A name for a control, from its label, never from what was typed in it. */
function nameOf(control: Element): string {
  const labelled = control.getAttribute('aria-label') || (control as HTMLInputElement).labels?.[0]?.firstChild?.textContent?.trim();
  if (labelled) return labelled;
  if (control.matches('button, a, summary')) return (control.textContent ?? '').trim().slice(0, 60);
  return control.id || control.localName;
}

const controlOf = (event: Event) => {
  const target = event.target instanceof Element ? event.target.closest(CONTROL) : null;
  return target && !target.closest(OWN) ? target : null;
};

const isTyping = (element: Element | null) => Boolean(element?.closest('input, textarea, select, math-field'));

function Stats({ recorder }: { recorder: Recorder }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!event.shiftKey || event.key.toLowerCase() !== 't' || event.ctrlKey || event.metaKey || event.altKey) return;
      if (isTyping(event.target instanceof Element ? event.target : null)) return;
      event.preventDefault();
      setOpen((was) => !was);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  return open ? (
    <Dashboard recorder={recorder} onClose={() => setOpen(false)} />
  ) : (
    <button data-tip="ux-open" type="button" className="ux-pill" onClick={() => setOpen(true)}>
      UX Stats
    </button>
  );
}

/** Returns what undoes it. */
export function startUxStats(): () => void {
  const recorder = createRecorder();
  const host = document.createElement('div');
  host.className = 'ux-root';
  document.body.append(host);
  const root = createRoot(host);
  root.render(<Stats recorder={recorder} />);

  const click = (event: Event) => {
    const control = controlOf(event);
    if (control) recorder.record('click', nameOf(control));
  };
  // As in v4.9.22: the value (first 120 characters) and, for a file picker, the file's name.
  const change = (event: Event) => {
    const control = controlOf(event);
    if (!control) return;
    const field = control as HTMLInputElement;
    const value = field.files?.[0]?.name ?? (typeof field.value === 'string' ? field.value.slice(0, 120) : undefined);
    recorder.record('change', nameOf(control), value);
  };
  let panel = '';
  const watch = new MutationObserver(() => {
    const name = document.querySelector('.panel-card')?.getAttribute('aria-label') ?? '';
    if (name && name !== panel) recorder.record('panel', `Panel: ${(panel = name)}`);
  });
  const leave = () => recorder.endSession();

  document.addEventListener('click', click, true);
  document.addEventListener('change', change, true);
  watch.observe(document.body, { subtree: true, childList: true, attributeFilter: ['aria-label'] });
  window.addEventListener('beforeunload', leave);

  return () => {
    document.removeEventListener('click', click, true);
    document.removeEventListener('change', change, true);
    window.removeEventListener('beforeunload', leave);
    watch.disconnect();
    root.unmount();
    host.remove();
  };
}

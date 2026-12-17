// A chart that a lesson makes with one of its `plots` functions, run as v4.9.22 ran it: the function
// gets the layout and the element, and draws with the page's own Plotly.
import { useEffect, useRef, useState } from 'react';
import { loadPlotly, plotLayout, resizeShown, revive } from '../../scripts/native';

type Props = { code: string; title: string; height: number; sourceId: string; theme: 'light' | 'dark' };

export default function ScriptPlotBlock({ code, title, height, sourceId, theme }: Props) {
  const host = useRef<HTMLDivElement | null>(null);
  const [problem, setProblem] = useState('');

  useEffect(() => {
    const frame = host.current!;
    let cancelled = false;
    let drop = () => {};
    setProblem('');
    const draw = (Plotly: NonNullable<ReturnType<typeof loadPlotly.now>>) => {
        if (cancelled) return;
        // A new element each time, so that no earlier handler stays on it.
        const element = frame.appendChild(document.createElement('div'));
        element.id = sourceId;
        element.style.height = `${height}px`;
        const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => resizeShown(Plotly, element));
        observer?.observe(element);
        drop = () => {
          observer?.disconnect();
          Plotly.purge(element);
          frame.replaceChildren();
        };
        try {
          revive(code)(plotLayout(), element);
        } catch (cause) {
          setProblem(`Chart: ${(cause as Error).message}`);
        }
    };
    const loaded = loadPlotly.now();
    if (loaded) draw(loaded);
    else loadPlotly().then(draw, () => setProblem('Chart: the chart library could not load.'));
    return () => {
      cancelled = true;
      drop();
    };
  }, [code, height, sourceId, theme]);

  return (
    <figure className="plotly-block">
      {/* The script may write beside its element, so it gets a parent of its own. */}
      <div ref={host} className="plotly-frame" role="group" aria-label={title || 'Interactive Plotly chart'} />
      {problem ? (
        <p className="unsupported-block" role="note">
          {problem}
        </p>
      ) : null}
    </figure>
  );
}

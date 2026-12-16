// A chart that a lesson makes with one of its `plots` functions. The function is read and computed by
// src/scripts; what it cannot read runs in the sandbox (ADR-0037). The chart adapter draws the result.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { RendererContext } from '../../renderers/core/types';
import { runPlotFunction, toPlotSpecFromSandbox, type PlotSpec } from '../../scripts/plot';
import { openHidden } from '../../sandbox/frame';
import { sanitizeLessonHtml } from '../../security/sanitizeLesson';
import { chartEventData, type ChartElement } from './chartEvents';
import { PlotlyBlock } from '../renderers/PlotlyBlock';

type Props = {
  code: string;
  title: string;
  height: number;
  sourceId: string;
  lessonId: string;
  sectionId: string;
  theme: RendererContext['theme'];
  layoutKey: string;
};

type Built = { spec: PlotSpec; events: string[]; notes: string } | { problem: string };

type Sandboxed = { send(source: string): void; close(): void };

/**
 * The same function, run as JavaScript in the sandbox. One that handles the chart's events keeps its
 * frame, and answers again after each of them.
 */
function runSandboxed(code: string, done: (built: Built) => void): Sandboxed {
  const frame: Sandboxed = openHidden({ kind: 'chart', code }, (reply) => {
    if ('error' in reply) return done({ problem: `Chart: ${reply.error}` });
    try {
      const { events, notes } = reply.done as { events?: unknown; notes?: unknown };
      const names = Array.isArray(events) ? events.filter((name): name is string => typeof name === 'string') : [];
      if (!names.length) frame.close();
      done({ spec: toPlotSpecFromSandbox(reply.done), events: names, notes: typeof notes === 'string' ? notes : '' });
    } catch (cause) {
      done({ problem: `Chart: ${(cause as Error).message}` });
    }
  });
  return frame;
}

// A function that sums over many points takes seconds to compute, so each is computed once.
const computed = new Map<string, Built>();

function build(code: string): Built {
  let built = computed.get(code);
  if (!built) {
    try {
      built = { spec: runPlotFunction(code), events: [], notes: '' };
    } catch (cause) {
      built = { problem: `Chart: ${(cause as Error).message}` };
    }
    remember(code, built);
  }
  return built;
}

function remember(code: string, built: Built) {
  if (computed.size >= 20) computed.delete(computed.keys().next().value!);
  computed.set(code, built);
}

export default function ScriptPlotBlock({ code, title, height, sourceId, ...context }: Props) {
  const [built, setBuilt] = useState(() => computed.get(code));
  const frame = useRef<Sandboxed | null>(null);

  useEffect(() => {
    const known = computed.get(code);
    setBuilt(known);
    if (known && 'spec' in known) return undefined;
    // After the next paint, so that the page shows before a long computation starts.
    const timer = setTimeout(() => {
      const read = build(code);
      if ('spec' in read) return setBuilt(read);
      setBuilt(undefined);
      frame.current = runSandboxed(code, (ran) => {
        // A chart with handlers lives with its frame, so it is run again the next time.
        if ('spec' in ran && ran.events.length) computed.delete(code);
        else remember(code, ran);
        setBuilt(ran);
      });
    }, 30);
    return () => {
      clearTimeout(timer);
      frame.current?.close();
      frame.current = null;
    };
  }, [code]);

  const source = useMemo(
    () => (built && 'spec' in built ? { sourceId, plotId: sourceId, title, height, ...built.spec } : undefined),
    [built, height, sourceId, title],
  );

  const events = built && 'spec' in built ? built.events.join(' ') : '';
  const notes = built && 'spec' in built ? built.notes : '';
  const notesRef = useRef<HTMLDivElement>(null);
  // What the frame sends back is cleaned like any lesson content.
  useEffect(() => notesRef.current?.replaceChildren(sanitizeLessonHtml(notes)), [notes, events]);

  const listen = useCallback(
    (chart: HTMLElement) => {
      for (const name of events.split(' ').filter(Boolean)) {
        const element = chart as ChartElement;
        element.removeAllListeners?.(name);
        element.on?.(name, (event) => frame.current?.send(`__event(${JSON.stringify(name)}, ${JSON.stringify(chartEventData(event))})`));
      }
    },
    [events],
  );

  if (built && 'problem' in built) {
    return (
      <p className="unsupported-block" role="note">
        {built.problem}
      </p>
    );
  }
  if (!source) return <p role="status">Drawing the chart…</p>;
  return (
    <>
      <PlotlyBlock source={source} onDrawn={events ? listen : undefined} {...context} />
      {events ? <div ref={notesRef} className="chart-notes" aria-live="polite" /> : null}
    </>
  );
}

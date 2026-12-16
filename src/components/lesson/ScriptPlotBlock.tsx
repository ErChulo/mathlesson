// A chart that a lesson makes with one of its `plots` functions. The function is read and computed by
// src/scripts; what it cannot read runs in the sandbox (ADR-0037). The chart adapter draws the result.
import { useEffect, useMemo, useState } from 'react';
import type { RendererContext } from '../../renderers/core/types';
import { runPlotFunction, toPlotSpecFromSandbox, type PlotSpec } from '../../scripts/plot';
import { runHidden } from '../../sandbox/frame';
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

type Built = { spec: PlotSpec } | { problem: string };

/** The same function, run as JavaScript in the sandbox. */
function runSandboxed(code: string, done: (built: Built) => void): () => void {
  return runHidden({ kind: 'chart', code }, (reply) => {
    if ('error' in reply) return done({ problem: `Chart: ${reply.error}` });
    try {
      done({ spec: toPlotSpecFromSandbox(reply.done) });
    } catch (cause) {
      done({ problem: `Chart: ${(cause as Error).message}` });
    }
  });
}

// A function that sums over many points takes seconds to compute, so each is computed once.
const computed = new Map<string, Built>();

function build(code: string): Built {
  let built = computed.get(code);
  if (!built) {
    try {
      built = { spec: runPlotFunction(code) };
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

  useEffect(() => {
    const known = computed.get(code);
    setBuilt(known);
    if (known && 'spec' in known) return undefined;
    let stop = () => {};
    // After the next paint, so that the page shows before a long computation starts.
    const timer = setTimeout(() => {
      const read = build(code);
      if ('spec' in read) return setBuilt(read);
      setBuilt(undefined);
      stop = runSandboxed(code, (ran) => {
        remember(code, ran);
        setBuilt(ran);
      });
    }, 30);
    return () => {
      clearTimeout(timer);
      stop();
    };
  }, [code]);

  const source = useMemo(
    () => (built && 'spec' in built ? { sourceId, plotId: sourceId, title, height, ...built.spec } : undefined),
    [built, height, sourceId, title],
  );

  if (built && 'problem' in built) {
    return (
      <p className="unsupported-block" role="note">
        {built.problem}
      </p>
    );
  }
  return source ? <PlotlyBlock source={source} {...context} /> : <p role="status">Drawing the chart…</p>;
}

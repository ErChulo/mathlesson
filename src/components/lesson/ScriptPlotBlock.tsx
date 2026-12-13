// A chart that a lesson makes with one of its `plots` functions. The function is read and computed by
// src/scripts, never run; the chart adapter draws what it describes.
import { useEffect, useMemo, useState } from 'react';
import type { RendererContext } from '../../renderers/core/types';
import { runPlotFunction, type PlotSpec } from '../../scripts/plot';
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
    if (computed.size >= 20) computed.delete(computed.keys().next().value!);
    computed.set(code, built);
  }
  return built;
}

export default function ScriptPlotBlock({ code, title, height, sourceId, ...context }: Props) {
  const [built, setBuilt] = useState(() => computed.get(code));

  useEffect(() => {
    const known = computed.get(code);
    setBuilt(known);
    if (known) return undefined;
    // After the next paint, so that the page shows before a long computation starts.
    const timer = setTimeout(() => setBuilt(build(code)), 30);
    return () => clearTimeout(timer);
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

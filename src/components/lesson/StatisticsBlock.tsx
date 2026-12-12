import { useMemo } from 'react';
import { compute, readConfig } from '../../statistics/compute';
import { StatisticsResult, type PlotContext } from '../panels/StatisticsResult';

export default function StatisticsBlock({ config, ...context }: { config: string; sourceId: string } & PlotContext) {
  const outcome = useMemo(() => {
    try {
      return { result: compute(readConfig(config)) };
    } catch (cause) {
      return { error: cause instanceof SyntaxError ? 'Its configuration cannot be read.' : (cause as Error).message };
    }
  }, [config]);

  if (!outcome.result) {
    return (
      <p className="unsupported-block" role="note">
        Statistics block: {outcome.error}
      </p>
    );
  }
  return <StatisticsResult result={outcome.result} {...context} />;
}

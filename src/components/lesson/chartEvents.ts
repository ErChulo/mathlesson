// What a chart's event tells a lesson's handler in the sandbox: plain values only, never the chart.
export type ChartElement = HTMLElement & {
  on?: (name: string, handler: (event: unknown) => void) => void;
  removeAllListeners?: (name: string) => void;
};

const POINT = ['x', 'y', 'z', 'text', 'label', 'value', 'pointNumber', 'pointIndex', 'curveNumber'];
const isPlain = (value: unknown) => value === null || ['string', 'number', 'boolean'].includes(typeof value);

export function chartEventData(event: unknown): Record<string, unknown> {
  if (typeof event !== 'object' || event === null) return {};
  const { points, ...rest } = event as Record<string, unknown>;
  // A zoom or a moved legend comes as names and values, such as "xaxis.range[0]".
  const data: Record<string, unknown> = Object.fromEntries(Object.entries(rest).filter(([, value]) => isPlain(value) || Array.isArray(value)));
  if (Array.isArray(points)) {
    data.points = (points as Array<Record<string, unknown>>).map((point) => Object.fromEntries(POINT.filter((key) => isPlain(point[key])).map((key) => [key, point[key]])));
  }
  return data;
}

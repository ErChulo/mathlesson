// The full Plotly, the one v4.9.22 loaded. It is packed as text and run when a chart is first needed:
// run at startup it delays the offline single file by two seconds. It sets the global `Plotly`,
// which lesson scripts call (ADR-0038).

export async function plotlyLibrary(): Promise<unknown> {
  const global = window as unknown as { Plotly?: unknown };
  if (!global.Plotly) {
    const source = (await import('../../../node_modules/plotly.js-dist-min/plotly.min.js?raw')).default;
    new Function(source).call(window);
  }
  return global.Plotly;
}

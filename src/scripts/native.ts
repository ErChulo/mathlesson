// Lesson JavaScript, run as v4.9.22 ran it: in the app's own page, with all the page can reach
// (ADR-0038). A lesson is a program; only its author decides what it does.

import { plotlyLibrary } from '../renderers/plotly/library';

type Fn = (...args: unknown[]) => unknown;

/** v4.9.22's table: numbers with two decimals, everything else as written. */
export function renderAqTable(table: { columnNames(): string[]; objects(): Record<string, unknown>[] }, caption = ''): string {
  const columns = table.columnNames();
  const cell = (value: unknown) => (typeof value === 'number' ? value.toFixed(2) : String(value));
  const head = columns.map((name) => `<th>${name}</th>`).join('');
  const rows = table.objects().map((row) => `<tr>${columns.map((name) => `<td>${cell(row[name])}</td>`).join('')}</tr>`);
  return `${caption ? `<p class="aq-caption">${caption}</p>` : ''}<table><thead><tr>${head}</tr></thead><tbody>${rows.join('')}</tbody></table>`;
}

/** A function a lesson saved as text. */
export function revive(source: string): Fn {
  const value = new Function(`"use strict"; return (${source}\n);`)() as unknown;
  if (typeof value !== 'function') throw new Error('This is not a function.');
  return value as Fn;
}

/**
 * A `javascript:` link in a lesson. The policy blocks the address itself, so its code is run here.
 */
export function runLinkScript(event: MouseEvent) {
  const link = (event.target as Element).closest('a[href]');
  const href = link?.getAttribute('href')?.trim() ?? '';
  if (event.defaultPrevented || !/^javascript:/i.test(href)) return;
  event.preventDefault();
  new Function(decodeURIComponent(href.slice('javascript:'.length))).call(window);
}

/** Throws the syntax error of a script's body, without running it. */
export function checkScript(code: string, ...names: string[]): void {
  new Function(...names, code);
}

let tables: Promise<unknown> | undefined;

/** Makes `aq` and `renderAqTable` the globals lesson scripts expect. */
export function loadTables() {
  tables ??= import('arquero').then((aq) => Object.assign(window, { aq, renderAqTable }));
  return tables;
}

/** The HTML that a table script, or a `tables` function, returns. */
export async function runTable(code: string, isFunction: boolean): Promise<string> {
  await loadTables();
  const { aq } = window as unknown as { aq: { ColumnTable: new () => never } };
  const result = isFunction ? revive(code)() : new Function('aq', 'renderAqTable', code)(aq, renderAqTable);
  if (result instanceof aq.ColumnTable) return renderAqTable(result);
  return result === null || result === undefined ? '' : String(result);
}

type PlotlyLibrary = {
  react(element: HTMLElement, data: unknown[], layout: unknown, config?: unknown): Promise<unknown>;
  relayout(element: HTMLElement, update: Record<string, unknown>): Promise<unknown>;
  purge(element: HTMLElement): void;
  Plots: { resize(element: HTMLElement): void };
};

let plotly: Promise<PlotlyLibrary> | undefined;

/** The full Plotly, also as the global that lesson scripts call. */
export function loadPlotly(): Promise<PlotlyLibrary> {
  // A load that fails (the page was leaving, or the network) is tried again the next time.
  plotly ??= (plotlyLibrary() as Promise<PlotlyLibrary>).catch((cause: unknown) => {
    plotly = undefined;
    throw cause;
  });
  return plotly;
}

/** Plotly refuses to resize a chart that is not on screen, such as one behind another page. */
export function resizeShown(Plotly: PlotlyLibrary | undefined, element: HTMLElement) {
  if (element.classList.contains('js-plotly-plot') && element.getClientRects().length) Plotly?.Plots.resize(element);
}

/** v4.9.22's PLOT_LAYOUT, in the colors of the theme in use. */
export function plotLayout() {
  const style = getComputedStyle(document.documentElement);
  const token = (name: string) => style.getPropertyValue(name).trim();
  const [text, muted, border] = [token('--color-text'), token('--color-text-muted'), token('--color-border')];
  const axis = () => ({ gridcolor: border, zerolinecolor: border, color: muted, linecolor: border });
  return {
    paper_bgcolor: 'rgba(0,0,0,0)',
    plot_bgcolor: 'rgba(0,0,0,0)',
    font: { color: text, family: token('--font-family-sans'), size: 12 },
    margin: { t: 10, b: 48, l: 48, r: 16 },
    xaxis: axis(),
    yaxis: axis(),
    legend: { bgcolor: 'rgba(0,0,0,0)', bordercolor: border, font: { color: text } },
  };
}

let boards: Promise<unknown> | undefined;

/** Makes `JXG` the global that board scripts expect. */
export function loadBoards() {
  boards ??= import('jsxgraph').then((module) => {
    const JXG = (module as { default?: unknown }).default ?? module;
    Object.assign(window, { JXG });
    return JXG;
  });
  return boards;
}

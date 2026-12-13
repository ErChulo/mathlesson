// The names a table script can use: aq (and aq.op), renderAqTable, and a few of JavaScript's own.
import type { Interpreter } from './interpret';
import { Aggregate, Descending, Table } from './table';
import { fitsItems, isRecord, Native, record, TableScriptError, toText, unsupported, type Record_ } from './values';

const native = (call: (args: unknown[]) => unknown) => new Native(call);
const space = (members: Record<string, unknown>, call: ((args: unknown[]) => unknown) | null = null) => new Native(call, new Map(Object.entries(members)));

const present = (rows: unknown[][]) => rows.map(([x]) => x).filter((x) => x !== null && x !== undefined && !Number.isNaN(x));
const numbers = (rows: unknown[][]) => present(rows).map(Number);
const total = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const mean = (xs: number[]) => (xs.length ? total(xs) / xs.length : undefined);
const variance = (xs: number[], less: number) => {
  if (xs.length <= less) return undefined;
  const at = mean(xs)!;
  return total(xs.map((x) => (x - at) ** 2)) / (xs.length - less);
};
const root = (x: number | undefined) => (x === undefined ? undefined : Math.sqrt(x));
function quantile(xs: number[], p: number) {
  if (!xs.length) return undefined;
  const sorted = [...xs].sort((a, b) => a - b);
  const at = (sorted.length - 1) * p;
  const low = Math.floor(at);
  return sorted[low] + (sorted[Math.ceil(at)] - sorted[low]) * (at - low);
}

const AGGREGATES: Record<string, (rows: unknown[][]) => unknown> = {
  count: (rows) => rows.length,
  valid: (rows) => present(rows).length,
  invalid: (rows) => rows.length - present(rows).length,
  distinct: (rows) => new Set(present(rows)).size,
  sum: (rows) => total(numbers(rows)),
  product: (rows) => numbers(rows).reduce((a, b) => a * b, 1),
  mean: (rows) => mean(numbers(rows)),
  average: (rows) => mean(numbers(rows)),
  median: (rows) => quantile(numbers(rows), 0.5),
  quantile: (rows) => quantile(numbers(rows), Number(rows[0]?.[1] ?? 0.5)),
  min: (rows) => (present(rows).length ? present(rows).reduce((a, b) => ((b as number) < (a as number) ? b : a)) : undefined),
  max: (rows) => (present(rows).length ? present(rows).reduce((a, b) => ((b as number) > (a as number) ? b : a)) : undefined),
  variance: (rows) => variance(numbers(rows), 1),
  variancep: (rows) => variance(numbers(rows), 0),
  stdev: (rows) => root(variance(numbers(rows), 1)),
  stdevp: (rows) => root(variance(numbers(rows), 0)),
};

const MATH = ['abs', 'ceil', 'floor', 'round', 'trunc', 'sign', 'sqrt', 'cbrt', 'exp', 'log', 'log2', 'log10', 'log1p', 'expm1', 'pow', 'min', 'max', 'sin', 'cos', 'tan', 'asin', 'acos', 'atan', 'atan2', 'hypot'] as const;

const mathMembers = () =>
  Object.fromEntries(MATH.map((name) => [name, native((args) => (Math[name] as (...xs: number[]) => number)(...args.map(Number)))]));

/** Copies data into objects of the script's own. */
function fromRows(data: unknown): Table {
  if (!Array.isArray(data) || !data.every(isRecord)) throw unsupported('aq.from with anything but a list of objects');
  const columns = data.length ? Object.keys(data[0]) : [];
  return new Table(columns, data.map((row) => Object.assign(record(), row)));
}

function fromColumns(data: unknown): Table {
  if (!isRecord(data) || !Object.values(data).every(Array.isArray)) throw unsupported('aq.table with anything but { column: [values] }');
  const columns = Object.keys(data);
  const length = Math.max(0, ...columns.map((column) => (data[column] as unknown[]).length));
  const rows = Array.from({ length }, (_, i) => Object.assign(record(), ...columns.map((column) => ({ [column]: (data[column] as unknown[])[i] }))) as Record_);
  return new Table(columns, rows);
}

/** v4.9.22's table: numbers with two decimals, everything else as written. */
function renderAqTable([table, caption]: unknown[]): string {
  if (!(table instanceof Table)) throw new TableScriptError('renderAqTable needs a table.');
  const head = caption ? `<p class="aq-caption">${toText(caption)}</p>` : '';
  const cell = (x: unknown) => (typeof x === 'number' ? x.toFixed(2) : toText(x));
  const rows = table.objects().map((row) => `<tr>${table.columns.map((column) => `<td>${cell(row[column])}</td>`).join('')}</tr>`);
  return `${head}<table><thead><tr>${table.columns.map((column) => `<th>${column}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table>`;
}

export function globals(run: Interpreter): Array<[string, unknown]> {
  const op = Object.fromEntries(
    Object.entries(AGGREGATES).map(([name, compute]) => [
      name,
      // Called with a column name, or with nothing, it describes the aggregate for rollup.
      new Native(([column, ...rest]) => new Aggregate(compute, column === undefined ? undefined : toText(column), rest), new Map([['aggregate', true]])),
    ]),
  );
  const scalar = {
    ...mathMembers(),
    row_number: native(() => run.rowNumber()),
    lower: native(([x]) => toText(x).toLowerCase()),
    upper: native(([x]) => toText(x).toUpperCase()),
  };
  const aq = space({
    from: native(([data]) => fromRows(data)),
    table: native(([data]) => fromColumns(data)),
    desc: native(([by]) => new Descending(by)),
    escape: native(([fn]) => fn),
    // `max` and `min` of aq.op are aggregates, as in Arquero.
    op: space({ ...scalar, ...op }),
  });
  const keys = (object: unknown) => {
    if (!isRecord(object)) throw unsupported('Object.keys of anything but an object');
    return object;
  };
  return [
    ['aq', aq],
    ['window', space({ aq })],
    ['renderAqTable', native(renderAqTable)],
    ['Math', space({ ...mathMembers(), PI: Math.PI, E: Math.E })],
    ['Object', space({
      keys: native(([o]) => Object.keys(keys(o))),
      values: native(([o]) => Object.values(keys(o))),
      entries: native(([o]) => Object.entries(keys(o))),
    })],
    ['Array', space({
      isArray: native(([x]) => Array.isArray(x)),
      from: native(([source, fn]) => {
        const items = Array.isArray(source) ? source : null;
        const length = items ? items.length : Number(isRecord(source) ? source.length : NaN);
        if (!Number.isInteger(length) || length < 0) throw unsupported('Array.from of this value');
        fitsItems(length);
        run.charge(length);
        return Array.from({ length }, (_, i) => (fn === undefined ? items?.[i] : run.invoke(fn, [items?.[i], i])));
      }),
    }, ([length]) => {
      // `Array(n)`, as the built-in charts wrote a list of n bar widths.
      if (typeof length !== 'number' || !Number.isInteger(length) || length < 0) throw unsupported('Array() with anything but a length');
      fitsItems(length);
      run.charge(length);
      return Array.from({ length }, () => undefined);
    })],
    ['Number', space({ isFinite: native(([x]) => Number.isFinite(x)), isInteger: native(([x]) => Number.isInteger(x)) }, ([x]) => Number(toText(x)))],
    ['String', native(([x]) => toText(x))],
    ['parseInt', native(([x, radix]) => Number.parseInt(toText(x), radix === undefined ? 10 : Number(radix)))],
    ['parseFloat', native(([x]) => Number.parseFloat(toText(x)))],
    ['isFinite', native(([x]) => Number.isFinite(Number(x)))],
    ['isNaN', native(([x]) => Number.isNaN(Number(x)))],
    ['undefined', undefined],
    ['NaN', Number.NaN],
    ['Infinity', Number.POSITIVE_INFINITY],
  ];
}

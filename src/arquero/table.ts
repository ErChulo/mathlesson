// The table verbs of Arquero that lesson scripts use, with its ordering and grouping rules.
import { fitsItems, record, TableScriptError, toText, unsupported, type Record_ } from './values';

/** How a script's function is evaluated for one row of a table. */
export type Evaluate = (fn: unknown, row: Record_ | undefined, group: Group, index: number) => unknown;
export type Group = { rows: Record_[]; cache: Map<unknown, unknown> };
export class Descending {
  constructor(readonly by: unknown) {}
}
/** `aq.op.sum("column")`: an aggregate named, not yet computed. */
export class Aggregate {
  constructor(
    readonly compute: (rows: unknown[][]) => unknown,
    readonly column: string | undefined,
    readonly rest: unknown[],
  ) {}
}

const value = (row: Record_, column: string) => (Object.hasOwn(row, column) ? row[column] : undefined);
const missing = (x: unknown) => x === null || x === undefined || Number.isNaN(x);
/** Missing values come first when ascending, as in Arquero. */
const compare = (a: unknown, b: unknown) => {
  if (missing(a) || missing(b)) return missing(a) ? (missing(b) ? 0 : -1) : 1;
  return (a as number) < (b as number) ? -1 : (a as number) > (b as number) ? 1 : 0;
};
const keyOf = (values: unknown[]) => JSON.stringify(values.map((x) => [typeof x, toText(x)]));

export class Table {
  constructor(
    readonly columns: string[],
    private readonly rows: Record_[],
    private readonly groups: string[] = [],
  ) {
    fitsItems(rows.length);
  }

  private make(columns: string[], rows: Record_[], groups = this.groups) {
    return new Table(columns, rows, groups);
  }

  private known(name: unknown): string {
    if (typeof name !== 'string' || !this.columns.includes(name)) throw new TableScriptError(`The table has no column "${toText(name)}".`);
    return name;
  }

  /** The column names a verb was given: names, or lists of names. */
  private names(args: unknown[]): string[] {
    return args.flat().map((name) => this.known(name));
  }

  objects(): Record_[] {
    return this.rows.map((row) => Object.assign(record(), row));
  }

  numRows() {
    return this.rows.length;
  }

  array(name: unknown) {
    const column = this.known(name);
    return this.rows.map((row) => value(row, column));
  }

  get(name: unknown, row: unknown = 0) {
    return this.array(name)[Number(row)];
  }

  private grouped(): Array<{ keys: Record_; group: Group }> {
    const found = new Map<string, { keys: Record_; group: Group }>();
    for (const row of this.rows) {
      const key = keyOf(this.groups.map((column) => value(row, column)));
      let entry = found.get(key);
      if (!entry) {
        const keys = record();
        for (const column of this.groups) keys[column] = value(row, column);
        found.set(key, (entry = { keys, group: { rows: [], cache: new Map() } }));
      }
      entry.group.rows.push(row);
    }
    return [...found.values()];
  }

  private groupsByRow() {
    const byRow = new Map<Record_, Group>();
    for (const { group } of this.grouped()) for (const row of group.rows) byRow.set(row, group);
    return byRow;
  }

  filter(fn: unknown, evaluate: Evaluate) {
    const byRow = this.groupsByRow();
    return this.make(this.columns, this.rows.filter((row, i) => evaluate(fn, row, byRow.get(row)!, i)));
  }

  derive(spec: Record_, evaluate: Evaluate) {
    const byRow = this.groupsByRow();
    const names = Object.keys(spec);
    const rows = this.rows.map((row, i) => {
      const out = Object.assign(record(), row);
      for (const name of names) out[name] = evaluate(spec[name], row, byRow.get(row)!, i);
      return out;
    });
    return this.make([...this.columns, ...names.filter((name) => !this.columns.includes(name))], rows);
  }

  select(args: unknown[]) {
    const pairs = args.flat().flatMap((arg): Array<[string, string]> => {
      if (typeof arg === 'string') return [[this.known(arg), arg]];
      return Object.entries(arg as Record_).map(([from, to]) => [this.known(from), toText(to)]);
    });
    const rows = this.rows.map((row) => Object.assign(record(), ...pairs.map(([from, to]) => ({ [to]: value(row, from) }))) as Record_);
    return this.make(pairs.map(([, to]) => to), rows, []);
  }

  rename(spec: Record_) {
    const to = (column: string) => (Object.hasOwn(spec, column) ? toText(spec[column]) : column);
    const rows = this.rows.map((row) => {
      const out = record();
      for (const column of this.columns) out[to(column)] = value(row, column);
      return out;
    });
    return this.make(this.columns.map(to), rows, this.groups.map(to));
  }

  groupby(args: unknown[], evaluate: Evaluate): Table {
    const [first] = args;
    if (args.length === 1 && typeof first === 'object' && first !== null && !Array.isArray(first)) {
      const spec = first as Record_;
      return this.derive(spec, evaluate).groupby(Object.keys(spec), evaluate);
    }
    return this.make(this.columns, this.rows, this.names(args));
  }

  ungroup() {
    return this.make(this.columns, this.rows, []);
  }

  rollup(spec: Record_, evaluate: Evaluate): Table {
    const names = Object.keys(spec);
    const groups = this.rows.length || this.groups.length ? this.grouped() : [{ keys: record(), group: { rows: [], cache: new Map() } }];
    const rows = groups.map(({ keys, group }) => {
      const out = Object.assign(record(), keys);
      for (const name of names) out[name] = evaluate(spec[name], undefined, group, 0);
      return out;
    });
    return this.make([...this.groups, ...names], rows, []);
  }

  count(options?: unknown) {
    const as = typeof options === 'object' && options !== null ? toText((options as Record_).as ?? 'count') : 'count';
    const rows = this.grouped().map(({ keys, group }) => Object.assign(record(), keys, { [as]: group.rows.length }));
    return this.make([...this.groups, as], rows, []);
  }

  orderby(args: unknown[], evaluate: Evaluate) {
    const byRow = this.groupsByRow();
    const keys = args.flat().map((arg, k) => {
      const down = arg instanceof Descending;
      const by = down ? arg.by : arg;
      const column = typeof by === 'string' ? this.known(by) : undefined;
      const values = new Map(this.rows.map((row, i) => [row, column === undefined ? evaluate(by, row, byRow.get(row)!, i) : value(row, column)]));
      return { k, down, values };
    });
    const rows = [...this.rows].sort((a, b) => {
      for (const { down, values } of keys) {
        const order = compare(values.get(a), values.get(b));
        if (order) return down ? -order : order;
      }
      return 0;
    });
    return this.make(this.columns, rows);
  }

  slice(start?: unknown, end?: unknown) {
    const at = (x: unknown) => (x === undefined ? undefined : Number(x));
    const rows = this.groups.length ? this.grouped().flatMap(({ group }) => group.rows.slice(at(start), at(end))) : this.rows.slice(at(start), at(end));
    return this.make(this.columns, rows);
  }

  dedupe(args: unknown[]) {
    const columns = args.length ? this.names(args) : this.columns;
    const seen = new Set<string>();
    const rows = this.rows.filter((row) => {
      const key = keyOf(columns.map((column) => value(row, column)));
      return seen.size < seen.add(key).size;
    });
    return this.make(this.columns, rows, []);
  }

  /** Inner join, or keep every row of this table (`left`). */
  join(other: unknown, on: unknown, left: boolean) {
    if (!(other instanceof Table)) throw unsupported('A join with something that is not a table');
    const [mine, theirs] = (Array.isArray(on) ? on : [on ?? this.columns.find((column) => other.columns.includes(column))]).map((side) => [side].flat());
    const own = this.names(mine);
    const their = (theirs ?? own).map((name) => other.known(name));
    const added = other.columns.filter((column) => !their.includes(column) && !this.columns.includes(column));
    const index = new Map<string, Record_[]>();
    for (const row of other.rows) {
      const key = keyOf(their.map((column) => value(row, column)));
      const same = index.get(key);
      if (same) same.push(row);
      else index.set(key, [row]);
    }
    const rows: Record_[] = [];
    for (const row of this.rows) {
      const matches: Array<Record_ | undefined> = index.get(keyOf(own.map((column) => value(row, column)))) ?? (left ? [undefined] : []);
      for (const match of matches) {
        const out = Object.assign(record(), row);
        for (const column of added) out[column] = match ? value(match, column) : undefined;
        rows.push(out);
      }
      fitsItems(rows.length);
    }
    return this.make([...this.columns, ...added], rows, []);
  }
}

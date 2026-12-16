// What `value.name` gives a script: own data, and the listed methods of lists, text, numbers and
// tables. No host object or method is ever handed over.
import type { Interpreter } from './interpret';
import { Table } from './table';
import { fitsItems, fitsText, isRecord, Host, Native, TableScriptError, toText, unsupported, Unsupported } from './values';

const native = (call: (args: unknown[]) => unknown) => new Native(call);
/** How JavaScript orders text when no comparison is given. */
const byCharacterCode = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
const number = (x: unknown) => (x === undefined ? undefined : Number(x));
const index = (name: string) => (/^(0|[1-9]\d*)$/.test(name) ? Number(name) : undefined);

function listMethod(run: Interpreter, list: unknown[], name: string): ((args: unknown[]) => unknown) | undefined {
  const each = (fn: unknown) => (item: unknown, i: number) => run.invoke(fn, [item, i, list]);
  const methods: Record<string, (args: unknown[]) => unknown> = {
    map: ([fn]) => list.map(each(fn)),
    flatMap: ([fn]) => {
      const out = list.flatMap(each(fn));
      fitsItems(out.length);
      return out;
    },
    forEach: ([fn]) => void list.forEach(each(fn)),
    filter: ([fn]) => list.filter(each(fn)),
    find: ([fn]) => list.find(each(fn)),
    findIndex: ([fn]) => list.findIndex(each(fn)),
    some: ([fn]) => list.some(each(fn)),
    every: ([fn]) => list.every(each(fn)),
    reduce: ([fn, ...start]) => {
      const step = (total: unknown, item: unknown, i: number) => run.invoke(fn, [total, item, i, list]);
      if (start.length) return list.reduce(step, start[0]);
      if (!list.length) throw new TableScriptError('reduce of an empty list needs a starting value.');
      return list.reduce(step);
    },
    push: (items) => {
      fitsItems(list.length + items.length);
      return list.push(...items);
    },
    join: ([separator]) => {
      const between = separator === undefined ? ',' : toText(separator);
      let out = '';
      list.forEach((item, i) => {
        out += (i ? between : '') + (item === null || item === undefined ? '' : toText(item));
        fitsText(out.length);
      });
      return out;
    },
    slice: ([start, end]) => list.slice(number(start), number(end)),
    concat: (items) => {
      const out = list.concat(...items);
      fitsItems(out.length);
      return out;
    },
    includes: ([item]) => list.includes(item),
    indexOf: ([item]) => list.indexOf(item),
    reverse: () => list.reverse(),
    fill: ([item, start, end]) => list.fill(item, number(start), number(end)),
    sort: ([fn]) => list.sort((a, b) => (fn === undefined ? byCharacterCode(toText(a), toText(b)) : Number(run.invoke(fn, [a, b])))),
  };
  return Object.hasOwn(methods, name) ? methods[name] : undefined;
}

function textMethod(text: string, name: string): ((args: unknown[]) => unknown) | undefined {
  const grown = (length: number) => fitsText(length);
  const pad = (side: 'padStart' | 'padEnd') => ([length, fill]: unknown[]) => {
    grown(Number(length));
    return text[side](Number(length), fill === undefined ? ' ' : toText(fill));
  };
  const methods: Record<string, (args: unknown[]) => unknown> = {
    toUpperCase: () => text.toUpperCase(),
    toLowerCase: () => text.toLowerCase(),
    trim: () => text.trim(),
    charAt: ([i]) => text.charAt(Number(i)),
    includes: ([part]) => text.includes(toText(part)),
    startsWith: ([part]) => text.startsWith(toText(part)),
    endsWith: ([part]) => text.endsWith(toText(part)),
    indexOf: ([part]) => text.indexOf(toText(part)),
    slice: ([start, end]) => text.slice(number(start), number(end)),
    split: ([by]) => {
      const out = text.split(toText(by));
      fitsItems(out.length);
      return out;
    },
    padStart: pad('padStart'),
    padEnd: pad('padEnd'),
    repeat: ([times]) => {
      grown(text.length * Number(times));
      return text.repeat(Number(times));
    },
    replace: ([from, to]) => {
      grown(text.length + toText(to).length);
      return text.replace(toText(from), () => toText(to));
    },
    replaceAll: ([from, to]) => {
      const parts = text.split(toText(from));
      grown(text.length + parts.length * toText(to).length);
      return parts.join(toText(to));
    },
    toString: () => text,
  };
  return Object.hasOwn(methods, name) ? methods[name] : undefined;
}

function numberMethod(value: number, name: string): ((args: unknown[]) => unknown) | undefined {
  const methods: Record<string, (args: unknown[]) => unknown> = {
    toFixed: ([digits]) => value.toFixed(number(digits)),
    toPrecision: ([digits]) => value.toPrecision(number(digits)),
    toExponential: ([digits]) => value.toExponential(number(digits)),
    toString: () => String(value),
    toLocaleString: () => value.toLocaleString('en-US'),
  };
  return Object.hasOwn(methods, name) ? methods[name] : undefined;
}

function tableMethod(run: Interpreter, table: Table, name: string): ((args: unknown[]) => unknown) | undefined {
  const evaluate = run.forRow.bind(run);
  const spec = (value: unknown) => {
    if (!isRecord(value)) throw unsupported(`${name} without a { name: expression } argument`);
    return value;
  };
  const methods: Record<string, (args: unknown[]) => unknown> = {
    filter: ([fn]) => table.filter(fn, evaluate),
    derive: ([value]) => table.derive(spec(value), evaluate),
    rollup: ([value]) => table.rollup(value === undefined ? spec(Object.create(null)) : spec(value), evaluate),
    groupby: (args) => table.groupby(args, evaluate),
    ungroup: () => table.ungroup(),
    orderby: (args) => table.orderby(args, evaluate),
    select: (args) => table.select(args),
    rename: ([value]) => table.rename(spec(value)),
    count: ([options]) => table.count(options),
    slice: ([start, end]) => table.slice(start, end),
    dedupe: (args) => table.dedupe(args),
    join: ([other, on]) => table.join(other, on, false),
    join_left: ([other, on]) => table.join(other, on, true),
    reify: () => table,
    objects: () => table.objects(),
    columnNames: () => [...table.columns],
    numRows: () => table.numRows(),
    array: ([column]) => table.array(column),
    get: ([column, row]) => table.get(column, row),
  };
  return Object.hasOwn(methods, name) ? methods[name] : undefined;
}

export function memberOf(run: Interpreter, object: unknown, name: string): unknown {
  if (object === null || object === undefined) {
    throw new TableScriptError(`Cannot read "${name}" of ${object}. In rollup, columns belong inside an aggregate such as aq.op.sum.`);
  }
  if (object instanceof Native) {
    if (!object.members.has(name)) throw new Unsupported(`"${name}" is not available to lesson scripts.`);
    return object.members.get(name);
  }
  if (object instanceof Host) {
    const found = object.member(name);
    if (found === undefined) throw new Unsupported(`"${name}" is not available to lesson scripts.`);
    return found;
  }
  if (isRecord(object)) return Object.hasOwn(object, name) ? object[name] : undefined;
  let method: ((args: unknown[]) => unknown) | undefined;
  if (Array.isArray(object)) {
    if (name === 'length') return object.length;
    const at = index(name);
    if (at !== undefined) return object[at];
    method = listMethod(run, object, name);
  } else if (typeof object === 'string') {
    if (name === 'length') return object.length;
    const at = index(name);
    if (at !== undefined) return object[at];
    method = textMethod(object, name);
  } else if (typeof object === 'number') method = numberMethod(object, name);
  else if (object instanceof Table) method = tableMethod(run, object, name);
  if (!method) throw unsupported(`"${name}"`);
  const call = method;
  return native((args) => {
    run.charge(Array.isArray(object) ? object.length + 1 : object instanceof Table ? object.numRows() + 1 : 1);
    const result = call(args);
    // Text a method builds costs its length, so that a loop cannot fill the memory with it.
    if (typeof result === 'string') run.charge(result.length >> 7);
    return result;
  });
}

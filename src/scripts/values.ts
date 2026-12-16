// What a table script can hold, and the limits it runs under. Objects a script makes have no
// prototype, so nothing it reaches leads to the program around it.
export class TableScriptError extends Error {}

/** Something the app's reader cannot do. It is not a mistake in the lesson: the sandbox runs it (ADR-0037). */
export class Unsupported extends TableScriptError {}

export const unsupported = (what: string) => new Unsupported(`${what} is not supported in lesson scripts.`);

export const LIMITS = { code: 20_000, steps: 30_000_000, stepsPerCall: 100_000, items: 20_000, text: 1_000_000, depth: 150 };

export type Record_ = { [key: string]: unknown };

export const record = (): Record_ => Object.create(null) as Record_;

export const isRecord = (value: unknown): value is Record_ => typeof value === 'object' && value !== null && Object.getPrototypeOf(value) === null;

const FORBIDDEN = new Set(['__proto__', 'constructor', 'prototype']);

export function propertyName(key: unknown): string {
  const name = String(typeof key === 'object' && key !== null ? '[object]' : key);
  if (FORBIDDEN.has(name)) throw unsupported(`Access to "${name}"`);
  return name;
}

/** A function the app gives to scripts, possibly with named members (Math, aq). */
export class Native {
  constructor(
    readonly call: ((args: unknown[]) => unknown) | null,
    readonly members: ReadonlyMap<string, unknown> = new Map(),
  ) {}
}

export const fitsText = (length: number) => {
  if (length > LIMITS.text) throw new TableScriptError('The script builds text that is too large.');
};

export const fitsItems = (length: number) => {
  if (length > LIMITS.items) throw new TableScriptError('The script builds a list with too many items.');
};

export function toText(value: unknown, depth = 0): string {
  if (depth > 5) return '';
  if (Array.isArray(value)) {
    let out = '';
    for (const [i, item] of value.entries()) {
      out += `${i ? ',' : ''}${item === null || item === undefined ? '' : toText(item, depth + 1)}`;
      fitsText(out.length);
    }
    return out;
  }
  if (typeof value === 'object' && value !== null) return '[object Object]';
  if (typeof value === 'function') throw unsupported('A function used as text');
  return String(value);
}

/** A thing of the app's that a script may hold, such as a board: only the members it lists can be read. */
export class Host {
  constructor(
    readonly member: (name: string) => unknown,
    readonly target?: unknown,
  ) {}
}

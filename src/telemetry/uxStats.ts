// v4.9.22's "UX Stats": which controls are used and in what order, kept in this browser only.
// Unlike v4.9.22 it never stores what was typed.
import { readJsonValue, writeJsonValue } from '../app/persistence';
import { storageKeys } from '../app/storageKeys';

export const MODES = {
  learner: 'Learner / student',
  author: 'Author / superuser',
  'mixed-development': 'Mixed / development',
} as const;
export type Mode = keyof typeof MODES;

export type UxEvent = { t: string; type: string; id: string; uxMode: Mode; value?: string };
export type UxSession = { start: string; end: string; duration_s: number; events: number; last_panel: string | null };
type Store = { events: UxEvent[]; counts: Record<string, number>; seq: Record<string, number>; sessions: UxSession[] };

const MAX_EVENTS = 2000;
const MAX_SESSIONS = 100;
const empty = (): Store => ({ events: [], counts: {}, seq: {}, sessions: [] });
const isStore = (value: unknown): value is Store => {
  const store = value as Partial<Store> | null;
  return Boolean(store && Array.isArray(store.events) && Array.isArray(store.sessions) && store.counts && store.seq);
};
const isMode = (value: unknown): value is Mode => typeof value === 'string' && Object.hasOwn(MODES, value);

export function createRecorder() {
  const storage = () => window.localStorage;
  const read = () => readJsonValue(storage(), storageKeys.uxStats, empty(), isStore);
  const write = (store: Store) => writeJsonValue(storage(), storageKeys.uxStats, store);
  const mode = () => readJsonValue<Mode>(storage(), storageKeys.uxMode, 'mixed-development', isMode);
  const started = Date.now();
  let count = 0;
  let last: string | null = null;
  let panel: string | null = null;

  const session = (): UxSession => ({
    start: new Date(started).toISOString(),
    end: new Date().toISOString(),
    duration_s: Math.round((Date.now() - started) / 1000),
    events: count,
    last_panel: panel,
  });

  function record(type: string, id: string, value?: string) {
    if (!id) return;
    const store = read();
    count += 1;
    if (type === 'panel') panel = id;
    store.events = [...store.events, { t: new Date().toISOString(), type, id, uxMode: mode(), ...(value ? { value } : {}) }].slice(-MAX_EVENTS);
    store.counts[id] = (store.counts[id] ?? 0) + 1;
    if (last && last !== id) store.seq[`${last}→${id}`] = (store.seq[`${last}→${id}`] ?? 0) + 1;
    last = id;
    write(store);
  }

  return {
    record,
    mode,
    setMode(next: Mode) {
      writeJsonValue(storage(), storageKeys.uxMode, next);
      record('telemetry', 'ux-mode-change', next);
    },
    endSession() {
      const store = read();
      store.sessions = [...store.sessions, session()].slice(-MAX_SESSIONS);
      write(store);
    },
    clear() {
      write(empty());
      last = null;
    },
    data: () => ({ uxMode: mode(), exportedAt: new Date().toISOString(), currentSession: session(), ...read() }),
  };
}
export type Recorder = ReturnType<typeof createRecorder>;

export function tier(count: number, max: number): 'T1' | 'T2' | 'T3' | 'T4' {
  const share = max ? count / max : 0;
  if (share >= 0.6) return 'T1';
  if (share >= 0.3) return 'T2';
  return share >= 0.1 ? 'T3' : 'T4';
}

export const ranked = (counts: Record<string, number>) => Object.entries(counts).sort((a, b) => b[1] - a[1]);

/** The Markov table and the insights of v4.9.22, over the twelve busiest controls. */
export function analyse(counts: Record<string, number>, seq: Record<string, number>) {
  const nodes = ranked(counts).slice(0, 12).map(([id]) => id);
  const probability: Record<string, Record<string, number>> = {};
  for (const from of nodes) {
    const steps = nodes.map((to) => (from === to ? 0 : (seq[`${from}→${to}`] ?? 0)));
    const total = steps.reduce((sum, n) => sum + n, 0);
    probability[from] = Object.fromEntries(nodes.map((to, i) => [to, total ? steps[i] / total : 0]));
  }
  const strong: Array<[string, string, number]> = nodes
    .flatMap((from) => nodes.filter((to) => to !== from && probability[from][to] >= 0.4).map((to): [string, string, number] => [from, to, probability[from][to]]))
    .sort((a, b) => b[2] - a[2]);
  const used = new Set<string>();
  const clusters = nodes.flatMap((from) => {
    if (used.has(from)) return [];
    const group = [from];
    used.add(from);
    for (const to of nodes) {
      if (!used.has(to) && probability[from][to] + probability[to][from] >= 0.15) {
        group.push(to);
        used.add(to);
      }
    }
    return [group];
  });
  const deadEnds = nodes.filter((from) => Math.max(0, ...nodes.filter((to) => to !== from).map((to) => probability[from][to])) < 0.1);
  const inbound = Object.fromEntries(nodes.map((to) => [to, nodes.filter((from) => from !== to && probability[from][to] > 0.15).length]));
  const bottlenecks = nodes.filter((id) => inbound[id] >= 3).sort((a, b) => inbound[b] - inbound[a]);
  const all = Object.values(counts).reduce((sum, n) => sum + n, 0) || 1;
  const orphans = nodes.filter((id) => inbound[id] === 0 && counts[id] / all < 0.03);
  return { nodes, probability, strong, clusters, deadEnds, bottlenecks, orphans };
}

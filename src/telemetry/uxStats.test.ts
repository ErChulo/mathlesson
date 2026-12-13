import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryStorage } from '../test/storage';
import { analyse, createRecorder, tier } from './uxStats';

beforeEach(() => vi.stubGlobal('localStorage', createMemoryStorage()));

describe('usage statistics (v4.9.22 UX Stats)', () => {
  it('counts events and the steps from one to the next', () => {
    const recorder = createRecorder();
    ['Menu', 'Quiz', 'Menu', 'Menu', 'Quiz'].forEach((id) => recorder.record('click', id));
    const data = recorder.data();
    expect(data.counts).toEqual({ Menu: 3, Quiz: 2 });
    expect(data.seq).toEqual({ 'Menu→Quiz': 2, 'Quiz→Menu': 1 });
    expect(data.events).toHaveLength(5);
    expect(data.events[0]).toMatchObject({ type: 'click', id: 'Menu', uxMode: 'mixed-development' });
  });

  it('keeps the last 2000 events, and the mode that was chosen', () => {
    const recorder = createRecorder();
    for (let i = 0; i < 2003; i += 1) recorder.record('click', `b${i % 3}`);
    expect(recorder.data().events).toHaveLength(2000);
    recorder.setMode('learner');
    expect(createRecorder().mode()).toBe('learner');
  });

  it('ranks by share of the busiest, and works out transition probabilities', () => {
    expect([tier(10, 10), tier(4, 10), tier(1, 10), tier(0, 10)]).toEqual(['T1', 'T2', 'T3', 'T4']);
    const result = analyse({ a: 5, b: 4, c: 1 }, { 'a→b': 3, 'a→c': 1, 'b→a': 2 });
    expect(result.probability.a.b).toBeCloseTo(0.75);
    expect(result.strong[0]).toEqual(['b', 'a', 1]);
    expect(result.deadEnds).toContain('c');
  });

  it('forgets everything on request', () => {
    const recorder = createRecorder();
    recorder.record('click', 'a');
    recorder.clear();
    expect(recorder.data()).toMatchObject({ counts: {}, seq: {}, events: [], sessions: [] });
  });
});

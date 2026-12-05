import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { usePersistentJsonState, usePersistentRawState } from './usePersistentState';

const isString = (value: unknown): value is string => typeof value === 'string';

beforeEach(() => window.localStorage.clear());

describe('N8: the setter is stable', () => {
  it('keeps one JSON setter across re-renders, even with a new inline validator each render', () => {
    const { result, rerender } = renderHook(({ key }) => usePersistentJsonState(key, 'a', (value: unknown): value is string => isString(value)), {
      initialProps: { key: 'mlr_test_a' },
    });
    const first = result.current[1];

    rerender({ key: 'mlr_test_a' });
    rerender({ key: 'mlr_test_a' });
    expect(result.current[1]).toBe(first);

    act(() => result.current[1]('b'));
    expect(result.current[0]).toBe('b');
    expect(result.current[1]).toBe(first);
  });

  it('keeps one raw setter across re-renders', () => {
    const { result, rerender } = renderHook(() => usePersistentRawState('mlr_test_raw', '0', (value) => value === '0' || value === '1'));
    const first = result.current[1];
    rerender();
    expect(result.current[1]).toBe(first);
  });

  it('gives a new setter for a new key, and that setter writes the new key', () => {
    const { result, rerender } = renderHook(({ key }) => usePersistentJsonState(key, 'a', isString), {
      initialProps: { key: 'mlr_test_a' },
    });
    const first = result.current[1];

    rerender({ key: 'mlr_test_b' });
    expect(result.current[1]).not.toBe(first);

    act(() => result.current[1]('z'));
    expect(window.localStorage.getItem('mlr_test_b')).toBe('"z"');
    expect(window.localStorage.getItem('mlr_test_a')).toBeNull();
  });

  it('reads with the latest validator after the setter was created', () => {
    window.localStorage.setItem('mlr_test_c', '"stored"');
    let accept = false;
    const { result, rerender } = renderHook(() =>
      usePersistentJsonState('mlr_test_c', 'fallback', (value: unknown): value is string => accept && isString(value)),
    );
    expect(result.current[0]).toBe('fallback');

    accept = true;
    rerender();
    act(() => result.current[1]((previous) => `${previous}!`));
    expect(result.current[0]).toBe('fallback!');
  });
});

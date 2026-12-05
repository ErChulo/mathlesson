import { type Dispatch, type SetStateAction, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { readJsonValue, readRawValue, writeJsonValue, writeRawValue, type StorageLike } from '../app/persistence';

function browserStorage(): StorageLike | undefined {
  if (typeof window === 'undefined') return undefined;

  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}

type Entry<T> = { value: T; changed: boolean };

/**
 * State is held per storage key, so a value is never paired with another key (B1) and a
 * change made just before a key switch is still written. Storage is read once per key (B3)
 * and written from an effect, never from a render or a state updater (B2). The setter keeps
 * its identity for as long as the key does (N8), like React's own setter for one state: `read`
 * may be a new inline function on every render, so it is read through a ref.
 */
function useStoredState<T>(
  key: string,
  read: (key: string) => T,
  write: (key: string, value: T) => void,
): [T, Dispatch<SetStateAction<T>>] {
  const [entries, setEntries] = useState<ReadonlyMap<string, Entry<T>>>(() => new Map());
  const written = useRef(new WeakSet<Entry<T>>());
  const readRef = useRef(read);
  useLayoutEffect(() => {
    readRef.current = read;
  });

  let entry = entries.get(key);
  if (!entry) {
    // First render for this key: load it, and let React re-render before committing.
    const loaded = { value: read(key), changed: false };
    entry = loaded;
    setEntries((current) => (current.has(key) ? current : new Map(current).set(key, loaded)));
  }

  useEffect(() => {
    entries.forEach((pending, pendingKey) => {
      if (!pending.changed || written.current.has(pending)) return;
      written.current.add(pending);
      write(pendingKey, pending.value);
    });
  }, [entries, write]);

  const setStoredValue = useCallback(
    (next: SetStateAction<T>) => {
      setEntries((current) => {
        const previous = current.get(key);
        const base = previous ? previous.value : readRef.current(key);
        const value = typeof next === 'function' ? (next as (previous: T) => T)(base) : next;
        return new Map(current).set(key, { value, changed: true });
      });
    },
    [key],
  );

  return [entry.value, setStoredValue];
}

function writeJson<T>(key: string, value: T): void {
  writeJsonValue(browserStorage(), key, value);
}

function writeRaw(key: string, value: string): void {
  writeRawValue(browserStorage(), key, value);
}

export function usePersistentJsonState<T>(
  key: string,
  fallback: T,
  isValid: (value: unknown) => value is T,
): [T, Dispatch<SetStateAction<T>>] {
  return useStoredState(key, (target) => readJsonValue(browserStorage(), target, fallback, isValid), writeJson<T>);
}

export function usePersistentRawState(
  key: string,
  fallback: string,
  isValid: (value: string) => boolean,
): [string, Dispatch<SetStateAction<string>>] {
  return useStoredState(key, (target) => readRawValue(browserStorage(), target, fallback, isValid), writeRaw);
}

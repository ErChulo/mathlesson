import { describe, expect, it } from 'vitest';
import { createMemoryStorage, ensureWebStorage, type StorageName } from './storage';

function expectWorkingStorage(storage: Storage | undefined) {
  expect(storage).toBeDefined();
  const s = storage as Storage;
  s.clear();
  expect(s.length).toBe(0);
  s.setItem('a', '1');
  s.setItem('b', '2');
  expect(s.getItem('a')).toBe('1');
  expect(s.length).toBe(2);
  expect([s.key(0), s.key(1)].sort()).toEqual(['a', 'b']);
  s.removeItem('a');
  expect(s.getItem('a')).toBeNull();
  s.clear();
  expect(s.length).toBe(0);
}

describe.each<StorageName>(['localStorage', 'sessionStorage'])('test environment %s', (name) => {
  it(`window.${name} is a working Storage in the test environment`, () => {
    expectWorkingStorage(window[name]);
  });

  it(`ensureWebStorage installs ${name} when it is undefined`, () => {
    const target = {};
    Object.defineProperty(target, name, { configurable: true, get: () => undefined });

    expect(ensureWebStorage(target)).toContain(name);
    expectWorkingStorage((target as Record<StorageName, Storage>)[name]);
  });

  it(`ensureWebStorage installs ${name} when accessing it throws`, () => {
    const target = {};
    Object.defineProperty(target, name, {
      configurable: true,
      get: () => {
        throw new DOMException('denied', 'SecurityError');
      },
    });

    expect(ensureWebStorage(target)).toContain(name);
    expectWorkingStorage((target as Record<StorageName, Storage>)[name]);
  });

  it(`ensureWebStorage leaves a working ${name} untouched`, () => {
    const existing = createMemoryStorage();
    const target = { localStorage: createMemoryStorage(), sessionStorage: createMemoryStorage(), [name]: existing };

    expect(ensureWebStorage(target)).toEqual([]);
    expect(target[name]).toBe(existing);
  });
});

describe('createMemoryStorage', () => {
  it('follows Storage semantics', () => {
    const storage = createMemoryStorage();

    storage.setItem('k', 1 as unknown as string);
    expect(storage.getItem('k')).toBe('1');
    expect(storage.getItem('missing')).toBeNull();
    expect(storage.key(0)).toBe('k');
    expect(storage.key(5)).toBeNull();
    expect(storage.length).toBe(1);
  });

  it('installs the same instance on extra targets', () => {
    const target = {};
    const mirror = {};

    ensureWebStorage(target, [mirror]);

    expect((mirror as Record<string, Storage>).localStorage).toBe((target as Record<string, Storage>).localStorage);
  });
});

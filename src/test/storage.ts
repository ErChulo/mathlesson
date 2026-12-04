/**
 * Test-environment Web Storage repair.
 *
 * Node >= 25 ships its own `localStorage` / `sessionStorage` globals. Without
 * `--localstorage-file` they evaluate to `undefined`, and they shadow the jsdom
 * storage Vitest would otherwise install, so `window.localStorage` is undefined
 * in tests. `ensureWebStorage` detects a missing or broken storage and installs
 * jsdom's own Storage when Vitest exposes the JSDOM instance, or an in-memory
 * Storage otherwise.
 */

export type StorageName = 'localStorage' | 'sessionStorage';

const storageNames: readonly StorageName[] = ['localStorage', 'sessionStorage'];

export function createMemoryStorage(): Storage {
  const values = new Map<string, string>();

  const storage = {
    get length() {
      return values.size;
    },
    key(index: number): string | null {
      return Array.from(values.keys())[index] ?? null;
    },
    getItem(key: string): string | null {
      return values.has(String(key)) ? (values.get(String(key)) as string) : null;
    },
    setItem(key: string, value: string): void {
      values.set(String(key), String(value));
    },
    removeItem(key: string): void {
      values.delete(String(key));
    },
    clear(): void {
      values.clear();
    },
  };

  return storage as Storage;
}

function readStorage(target: object, name: StorageName): Storage | undefined {
  try {
    const candidate = (target as Record<string, unknown>)[name];
    if (candidate && typeof (candidate as Storage).getItem === 'function' && typeof (candidate as Storage).setItem === 'function') {
      return candidate as Storage;
    }
  } catch {
    // Accessing storage can throw (e.g. SecurityError); treat as missing.
  }
  return undefined;
}

type JsdomGlobal = { jsdom?: { window?: Partial<Record<StorageName, Storage>> } };

function jsdomStorage(name: StorageName): Storage | undefined {
  const jsdomWindow = (globalThis as JsdomGlobal).jsdom?.window;
  return jsdomWindow ? readStorage(jsdomWindow, name) : undefined;
}

/**
 * Ensures `target.localStorage` and `target.sessionStorage` are working Storage
 * objects. Existing working storage is left untouched. Returns the names that
 * were installed.
 */
export function ensureWebStorage(target: object, extraTargets: object[] = []): StorageName[] {
  const installed: StorageName[] = [];

  for (const name of storageNames) {
    if (readStorage(target, name)) continue;

    const replacement = jsdomStorage(name) ?? createMemoryStorage();
    for (const host of [target, ...extraTargets]) {
      Object.defineProperty(host, name, { configurable: true, enumerable: true, get: () => replacement });
    }
    installed.push(name);
  }

  return installed;
}

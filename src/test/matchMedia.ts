import { vi } from 'vitest';

type Listener = (event: MediaQueryListEvent) => void;

/**
 * jsdom has no matchMedia. This installs one whose queries are answered from `state`.
 * `set` changes an answer and notifies the listeners, like a real media change.
 */
export function installMatchMedia(initial: Record<string, boolean> = {}) {
  const state = new Map(Object.entries(initial));
  const listeners = new Map<string, Set<Listener>>();

  vi.stubGlobal(
    'matchMedia',
    vi.fn((media: string) => ({
      get matches() {
        return state.get(media) ?? false;
      },
      media,
      onchange: null,
      addEventListener: (_type: string, listener: Listener) => {
        if (!listeners.has(media)) listeners.set(media, new Set());
        listeners.get(media)!.add(listener);
      },
      removeEventListener: (_type: string, listener: Listener) => listeners.get(media)?.delete(listener),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  );

  return {
    set(media: string, matches: boolean) {
      state.set(media, matches);
      listeners.get(media)?.forEach((listener) => listener({ matches, media } as MediaQueryListEvent));
    },
  };
}

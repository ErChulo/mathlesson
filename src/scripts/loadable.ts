// Code fetched once, that can also be had at once: the browser's Print menu gives the page no time
// to wait, so what is already loaded must be drawn in the same pass.
export type Loadable<T> = (() => Promise<T>) & {
  /** What was loaded, or nothing yet. */
  now(): T | undefined;
};

export function loadable<T>(load: () => Promise<T>): Loadable<T> {
  let value: T | undefined;
  let pending: Promise<T> | undefined;
  const get = () =>
    (pending ??= load().then(
      (loaded) => (value = loaded),
      (cause: unknown) => {
        // A load that fails (the page was leaving, or the network) is tried again the next time.
        pending = undefined;
        throw cause;
      },
    ));
  return Object.assign(get, { now: () => value });
}

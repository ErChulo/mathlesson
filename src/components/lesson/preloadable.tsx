// A component loaded when a section needs it, as with lazy(), that is drawn at once when its code
// is already here.
import { lazy, useState, type ComponentType } from 'react';
import { loadable } from '../../scripts/loadable';

export function preloadable<P extends object>(load: () => Promise<ComponentType<P>>) {
  const get = loadable(load);
  const Lazy = lazy(() => get().then((component) => ({ default: component })));
  function Preloadable(props: P) {
    // Chosen once, so that a block is not mounted again when its code arrives.
    const [Component] = useState<ComponentType<P>>(() => get.now() ?? (Lazy as unknown as ComponentType<P>));
    return <Component {...props} />;
  }
  return Object.assign(Preloadable, { preload: get });
}

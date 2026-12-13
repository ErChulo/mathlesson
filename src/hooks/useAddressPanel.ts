import { useEffect, useRef } from 'react';

/** Opens the panel named after the # of the address, on load and whenever it changes. */
export function useAddressPanel(open: (id: string) => void) {
  const latest = useRef(open);
  latest.current = open;

  useEffect(() => {
    const follow = () => {
      const id = window.location.hash.slice(1);
      if (id) latest.current(id);
    };
    follow();
    window.addEventListener('hashchange', follow);
    return () => window.removeEventListener('hashchange', follow);
  }, []);
}

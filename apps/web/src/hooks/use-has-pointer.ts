import { useSyncExternalStore } from 'react';

const QUERY = '(any-pointer: fine)';

function subscribe(onChange: () => void) {
  const mql = window.matchMedia(QUERY);
  mql.addEventListener('change', onChange);
  return () => mql.removeEventListener('change', onChange);
}

/**
 * Only hide pointer controls on touch devices without a fine pointer. TV remotes
 * can provide a cursor while reporting a coarse pointer or no pointer at all.
 */
export function useHasPointer() {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(QUERY).matches || !(navigator.maxTouchPoints > 0),
    () => false,
  );
}

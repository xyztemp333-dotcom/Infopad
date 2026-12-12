import { useLayoutEffect, useRef } from 'react';

/** A ref that always holds the newest value, for timers and document listeners. */
export function useLatest(value) {
  const ref = useRef(value);
  useLayoutEffect(() => {
    ref.current = value;
  });
  return ref;
}

import { useSyncExternalStore } from 'react';

const EVERY = 10_000;
let now = Date.now();
const tick = () => Math.floor(Date.now() / EVERY) * EVERY;

/** The current time, updated every 10 seconds and when the tab is shown again. */
export function useNow() {
  useSyncExternalStore(subscribe, tick);
  return (now = Math.max(now, Date.now()));
}
function subscribe(changed) {
  const timer = setInterval(changed, 1000);
  document.addEventListener('visibilitychange', changed);
  return () => {
    clearInterval(timer);
    document.removeEventListener('visibilitychange', changed);
  };
}

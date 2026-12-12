import { useEffect } from 'react';
import { useDispatch } from 'react-redux';
import { adminApi } from '../store/adminApi.js';

const MINUTE = 60_000;
const IDLE = 30 * MINUTE; // the server decides, this only hides the numbers on time

/** Keeps the session alive while the dashboard is used, and calls `onExpired` once it has ended. */
export function useAdminSession(onExpired) {
  const dispatch = useDispatch();
  useEffect(() => {
    let lastCheck = Date.now();
    let timer;
    let stopped = false;

    async function check() {
      lastCheck = Date.now();
      clearTimeout(timer);
      timer = setTimeout(check, IDLE + 5_000);
      const request = dispatch(adminApi.endpoints.adminMe.initiate(undefined, { subscribe: false, forceRefetch: true }));
      const { data } = await request;
      if (!stopped && data && !data.signedIn) onExpired();
    }
    const onActivity = () => { if (Date.now() - lastCheck > MINUTE) check(); };
    const onReturn = () => { if (document.visibilityState === 'visible' && Date.now() - lastCheck > IDLE) check(); };

    timer = setTimeout(check, IDLE + 5_000);
    document.addEventListener('pointerdown', onActivity);
    document.addEventListener('keydown', onActivity);
    document.addEventListener('visibilitychange', onReturn);
    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener('pointerdown', onActivity);
      document.removeEventListener('keydown', onActivity);
      document.removeEventListener('visibilitychange', onReturn);
    };
  }, [dispatch, onExpired]);
}

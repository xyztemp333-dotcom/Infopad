import { useEffect } from 'react';
import Logo from './Logo.jsx';

/** Shown instead of the login form when the server could not say who is logged in, for example while it wakes up. */
export default function Retry({ onRetry, busy }) {
  useEffect(() => {
    const id = setInterval(onRetry, 5000);
    return () => clearInterval(id);
  }, [onRetry]);
  return (
    <div id="site">
      <header className="ahead"><div className="wrap"><Logo /></div></header>
      <section className="auth">
        <div className="card" role="status">
          <h2>InfoPad is waking up</h2>
          <p className="sub">We could not check your login yet. This can take up to a minute, and we keep trying.</p>
          <button type="button" className="btn full" onClick={onRetry} disabled={busy}>{busy ? 'Trying' : 'Retry'}</button>
        </div>
      </section>
    </div>
  );
}

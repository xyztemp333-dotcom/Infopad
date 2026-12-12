import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { formatTime } from '../../lib/text.js';
import { errorMessage, useLoginMutation } from '../../store/api.js';
import { PasswordField, SubmitButton, TextField } from './fields.jsx';

// The demo account only exists on a developer's machine, so only there is it filled in.
const DEMO = import.meta.env.DEV ? { username: 'demo', password: 'demo1234' } : { username: '', password: '' };

export default function LoginForm({ created, onLogin }) {
  const [login, { isLoading }] = useLoginMutation();
  const [username, setUsername] = useState(created || DEMO.username);
  const [password, setPassword] = useState(created ? '' : DEMO.password);
  const [remember, setRemember] = useState(false);
  const [errors, setErrors] = useState({});
  const [lockedUntil, setLockedUntil] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [message, setMessage] = useState(created ? 'Account created. Log in with your new username and password.' : '');
  const userRef = useRef(null);
  const passRef = useRef(null);
  const submitRef = useRef(null);
  const locked = secondsLeft > 0;

  useEffect(() => {
    const first = created ? passRef : DEMO.username ? submitRef : userRef;
    first.current.focus({ preventScroll: true });
  }, [created]);

  useEffect(() => {
    if (!lockedUntil) return;
    const tick = () => setSecondsLeft(Math.max(0, Math.ceil((lockedUntil - Date.now()) / 1000)));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [lockedUntil]);

  async function submit(e) {
    e.preventDefault();
    if (isLoading || locked) return;
    const u = username.trim().toLowerCase();
    setErrors({ ...(!u && { u: 'Enter your username.' }), ...(!password && { p: 'Enter your password.' }) });
    if (!u) return userRef.current.focus();
    if (!password) return passRef.current.focus();
    try {
      onLogin(await login({ username: u, password, remember }).unwrap());
    } catch (error) {
      const retryAfter = error.data?.error?.retryAfter;
      if (retryAfter) return setLockedUntil(Date.now() + retryAfter * 1000);
      setErrors({ p: errorMessage(error) });
      passRef.current.select();
    }
  }

  const passwordError = locked ? 'Too many wrong passwords. For your safety, this account is paused for a few minutes.' : errors.p;

  return (
    <>
      <h2>Log in to InfoPad</h2>
      <p className="sub">Welcome back. Your notes are waiting.</p>
      {message && <div className="msg ok" role="status">{message}</div>}
      <form id="f" noValidate onSubmit={submit}>
        <TextField id="u" label="Username" name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} ref={userRef}
          value={username} error={errors.u} onChange={e => { setUsername(e.target.value); setErrors({ ...errors, u: '' }); }} />
        <PasswordField id="p" label="Password" name="password" autoComplete="current-password" ref={passRef}
          value={password} error={passwordError} onChange={e => { setPassword(e.target.value); setErrors({ ...errors, p: '' }); }}
          after={<div className="under"><a href="#forgot" onClick={e => { e.preventDefault(); setMessage('Password reset will come in a later version. For now, contact support.'); }}>Forgot password?</a></div>} />
        <label className="remember"><input type="checkbox" checked={remember} onChange={e => setRemember(e.target.checked)} />Keep me logged in on this device</label>
        <SubmitButton ref={submitRef} busy={isLoading && 'Logging in'} disabled={locked}>{locked ? `Try again in ${formatTime(secondsLeft)}` : 'Log in'}</SubmitButton>
      </form>
      {DEMO.username && !created && <p className="demo">Demo account filled in. Just click Log in.</p>}
      <div className="or">New to InfoPad?</div>
      <Link className="btn ghost full" to="/signup" state={{ slide: 'in-r' }}>Create an account</Link>
    </>
  );
}

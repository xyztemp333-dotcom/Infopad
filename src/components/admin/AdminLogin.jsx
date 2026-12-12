import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { errorMessage } from '../../store/api.js';
import { useAdminLoginMutation } from '../../store/adminApi.js';
import { PasswordField, SubmitButton, TextField } from '../auth/fields.jsx';
import Icon from '../Icon.jsx';
import Logo from '../Logo.jsx';

export default function AdminLogin({ notice, remembered, onContinue, onSignedIn }) {
  const [login, { isLoading }] = useAdminLoginMutation();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(false);
  const [error, setError] = useState('');
  const userRef = useRef(null);
  const passRef = useRef(null);

  useEffect(() => userRef.current.focus({ preventScroll: true }), []);

  async function submit(e) {
    e.preventDefault();
    if (isLoading) return;
    const u = username.trim().toLowerCase();
    if (!u || !password) {
      setError('Enter the admin username and password.');
      return (u ? passRef : userRef).current.focus();
    }
    try {
      await login({ username: u, password, remember }).unwrap();
      onSignedIn();
    } catch (problem) {
      setError(errorMessage(problem));
      passRef.current.select();
    }
  }

  const change = set => e => { set(e.target.value); setError(''); };

  return (
    <>
      <header className="ahead">
        <div className="wrap">
          <Logo />
          <Link className="back" to="/"><Icon name="back" size={14} stroke={2.2} />Back to home</Link>
        </div>
      </header>
      <section className="auth">
        <div className="card sacard">
          <div className="shield"><Icon name="shield" size={26} round /></div>
          <h2>Restricted access</h2>
          <p className="sub">Super admin sign-in. There is only one account.</p>
          {notice && <div className="msg err" role="status">{notice}</div>}
          <form noValidate onSubmit={submit}>
            <TextField id="sau" label="Admin username" autoComplete="username" autoCapitalize="none" spellCheck={false} placeholder="Enter admin username"
              ref={userRef} value={username} onChange={change(setUsername)} />
            <PasswordField id="sap" label="Password" autoComplete="current-password" ref={passRef} value={password} error={error} onChange={change(setPassword)} />
            <label className="remember"><input type="checkbox" checked={remember} onChange={e => setRemember(e.target.checked)} />Remember this device for 30 days</label>
            <SubmitButton busy={isLoading && 'Checking'}>Enter dashboard</SubmitButton>
          </form>
          {remembered && <button type="button" className="btn ghost full" style={{ marginTop: 12 }} onClick={onContinue}>Continue on this remembered device</button>}
          <p className="demo">No sign-up and no password reset here. Five wrong tries pause sign-in for 5 minutes. Tick Remember only on your own computer.</p>
        </div>
      </section>
    </>
  );
}

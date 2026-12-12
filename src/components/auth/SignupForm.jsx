import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { USERNAME_PATTERN, passwordOk, passwordRules } from '../../../shared/rules.js';
import { errorMessage, useSignupMutation, useUsernameAvailableQuery } from '../../store/api.js';
import { FieldError, PasswordField, SubmitButton, TextField } from './fields.jsx';

const RULES = [['len', '8 or more characters'], ['num', 'At least one number'], ['let', 'At least one letter']];
const FIELD_IDS = { username: 'u', mobile: 'ph', password: 'p' }; // server field names
const formatPhone = v => {
  const d = v.replace(/\D/g, '').slice(0, 10);
  return d.length > 5 ? d.slice(0, 5) + ' ' + d.slice(5) : d;
};

/** '' while typing has not settled, so the server is asked once per name and not once per key. */
function useSettled(value, delay = 350) {
  const [settled, setSettled] = useState('');
  useEffect(() => {
    const id = setTimeout(() => setSettled(value), delay);
    return () => clearTimeout(id);
  }, [value, delay]);
  return settled === value ? value : '';
}

export default function SignupForm() {
  const navigate = useNavigate();
  const formRef = useRef(null);
  const [signup, { isLoading }] = useSignupMutation();
  const [values, setValues] = useState({ u: '', ph: '', p: '', p2: '' });
  const [errors, setErrors] = useState({});

  const username = values.u.trim().toLowerCase();
  const validName = USERNAME_PATTERN.test(username);
  const settled = useSettled(validName ? username : '');
  const { currentData: available } = useUsernameAvailableQuery(settled, { skip: !settled });
  const nameError = !username ? '' : !validName ? 'Use 3 to 20 letters, numbers, dots or underscores.' : available === false ? 'That username is taken. Try another.' : '';
  const rules = passwordRules(values.p);

  useEffect(() => formRef.current.elements.u.focus({ preventScroll: true }), []);

  function change(e) {
    const { id } = e.target;
    const next = { ...values, [id]: id === 'ph' ? formatPhone(e.target.value) : e.target.value };
    setValues(next);
    setErrors({
      ...errors,
      [id]: '',
      ...((id === 'p' || id === 'p2') && next.p2 && { p2: next.p2 === next.p ? '' : 'Passwords do not match yet.' }),
    });
  }

  function show(found) {
    setErrors(found);
    const first = Object.keys(found).find(k => found[k]);
    if (first) formRef.current.elements[first].focus();
    return !first;
  }

  async function submit(e) {
    e.preventDefault();
    if (isLoading) return;
    const { p, p2 } = values;
    const mobile = values.ph.replace(/\D/g, '');
    const ok = show({
      u: username ? nameError : 'Choose a username.',
      ph: mobile.length === 10 ? '' : 'Enter your 10-digit mobile number.',
      p: passwordOk(p) ? '' : 'Your password does not meet the rules above yet.',
      p2: !p2 ? 'Type your password again.' : p2 === p ? '' : 'Passwords do not match.',
    });
    if (!ok) return;
    try {
      await signup({ username, mobile, password: p }).unwrap();
      navigate('/login', { state: { slide: 'in-l', created: username } });
    } catch (error) {
      show({ [FIELD_IDS[error.data?.error?.field] || 'p2']: errorMessage(error) });
    }
  }

  return (
    <>
      <h2>Create your account</h2>
      <p className="sub">It takes less than a minute.</p>
      <form id="f" noValidate onSubmit={submit} ref={formRef}>
        <TextField id="u" label="Username" name="username" autoComplete="username" autoCapitalize="none" spellCheck={false}
          value={values.u} error={errors.u || nameError} ok={available && !errors.u ? 'Username is available' : ''} onChange={change} />
        <div className="field">
          <label htmlFor="ph">Mobile number</label>
          <div className={errors.ph ? 'pw pre bad' : 'pw pre'}>
            <span>+91</span>
            <input id="ph" type="tel" inputMode="numeric" autoComplete="tel-national" maxLength={11} placeholder="98765 43210"
              aria-describedby="ph-e" aria-invalid={!!errors.ph} value={values.ph} onChange={change} />
          </div>
          <FieldError id="ph">{errors.ph}</FieldError>
        </div>
        <PasswordField id="p" label="Password" autoComplete="new-password" maxLength={128} value={values.p} error={errors.p} onChange={change}>
          <ul className="rules">{RULES.map(([k, text]) => <li key={k} className={rules[k] ? 'met' : undefined}>{text}</li>)}</ul>
        </PasswordField>
        <PasswordField id="p2" label="Confirm password" autoComplete="new-password" maxLength={128} value={values.p2} error={errors.p2} onChange={change} />
        <SubmitButton busy={isLoading && 'Creating account'}>Create account</SubmitButton>
      </form>
      <div className="or">Already have an account?</div>
      <Link className="btn ghost full" to="/login" state={{ slide: 'in-l' }}>Log in</Link>
    </>
  );
}

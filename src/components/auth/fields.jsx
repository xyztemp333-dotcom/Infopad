import { useRef, useState } from 'react';

export const FieldError = ({ id, children }) => <p className="ferr" id={`${id}-e`} aria-live="polite">{children}</p>;

export function TextField({ id, label, error, ok, ...input }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input id={id} className={error ? 'bad' : undefined} aria-invalid={!!error} aria-describedby={`${id}-e ${id}-ok`} {...input} />
      <p className="fok" id={`${id}-ok`} aria-live="polite">{ok}</p>
      <FieldError id={id}>{error}</FieldError>
    </div>
  );
}

/** `children` sits between the input and its error, for rules or hints. */
export function PasswordField({ id, label, error, after, children, ref, ...input }) {
  const inner = useRef(null);
  const [visible, setVisible] = useState(false);
  const [caps, setCaps] = useState(false);
  const checkCaps = e => setCaps(e.getModifierState('CapsLock'));
  const inputRef = ref || inner;
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className={error ? 'pw bad' : 'pw'}>
        <input id={id} ref={inputRef} type={visible ? 'text' : 'password'} aria-invalid={!!error} aria-describedby={`${id}-e`}
          onKeyDown={checkCaps} onKeyUp={checkCaps} {...input} />
        <button type="button" className="eye" aria-label={visible ? 'Hide password' : 'Show password'} aria-pressed={visible}
          onClick={() => { setVisible(!visible); inputRef.current.focus(); }}>{visible ? 'Hide' : 'Show'}</button>
      </div>
      <p className="caps" hidden={!caps}>Caps Lock is on</p>
      {children}
      <FieldError id={id}>{error}</FieldError>
      {after}
    </div>
  );
}

export function SubmitButton({ busy, disabled, children, ref }) {
  return (
    <button className="btn full" type="submit" ref={ref} disabled={!!busy || disabled}>
      {busy && <i className="spin" aria-hidden="true" />}<span>{busy || children}</span>
    </button>
  );
}

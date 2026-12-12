import { useEffect, useState } from 'react';

/** For things that cannot be undone: the first click asks, the second one within 4 seconds does it. */
export default function ConfirmButton({ ask, onConfirm, children, className, ...rest }) {
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!asking) return;
    const id = setTimeout(() => setAsking(false), 4000);
    return () => clearTimeout(id);
  }, [asking]);
  async function click() {
    if (!asking) return setAsking(true);
    setAsking(false);
    setBusy(true);
    await onConfirm();
    setBusy(false);
  }
  return (
    <button type="button" {...rest} className={asking ? `${className} asking` : className} disabled={busy} onClick={click} onBlur={() => setAsking(false)}
      aria-label={asking ? ask : rest['aria-label']}>{asking ? ask : children}</button>
  );
}

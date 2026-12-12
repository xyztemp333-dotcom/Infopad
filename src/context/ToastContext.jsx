import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';

const ToastContext = createContext(null);
/** const toast = useToast(); toast('Saved'); toast('Deleted', { action: 'Undo', onAction, time: 5000 }) */
export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }) {
  const [shown, setShown] = useState(null);
  const timer = useRef(null);
  const toast = useCallback((text, { action, onAction, time = 2600 } = {}) => {
    setShown({ text, action, onAction });
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setShown(null), time);
  }, []);
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <ToastContext value={toast}>
      {children}
      <div className="toast" role="status" hidden={!shown}>
        {shown?.text}
        {shown?.action && <button type="button" onClick={() => { setShown(null); shown.onAction(); }}>{shown.action}</button>}
      </div>
    </ToastContext>
  );
}

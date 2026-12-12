import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';

const ToastContext = createContext(null);
/** const toast = useToast(); toast('Saved') */
export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }) {
  const [text, setText] = useState('');
  const timer = useRef(null);
  const toast = useCallback(message => {
    setText(message);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setText(''), 2600);
  }, []);
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <ToastContext value={toast}>
      {children}
      <div className="toast" role="status" hidden={!text}>{text}</div>
    </ToastContext>
  );
}

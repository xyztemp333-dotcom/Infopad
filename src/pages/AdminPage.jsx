import { useCallback, useEffect, useRef, useState } from 'react';
import AdminDashboard from '../components/admin/AdminDashboard.jsx';
import AdminLogin from '../components/admin/AdminLogin.jsx';
import { errorMessage } from '../store/api.js';
import { useAdminMeQuery, useAdminResumeMutation } from '../store/adminApi.js';
import '../styles/admin.css';

const SIGNED_OUT = 'infopad-admin-signed-out'; // set until this tab closes, so logging out is not undone straight away
const readSignedOut = () => {
  try { return !!sessionStorage.getItem(SIGNED_OUT); } catch { return false; }
};

/** /manage: the super admin's sign-in, and the dashboard behind it. */
export default function AdminPage() {
  const { data: me, error, refetch } = useAdminMeQuery(undefined, { refetchOnMountOrArgChange: true });
  const [resume, { isLoading: resuming }] = useAdminResumeMutation();
  const [askFirst, setAskFirst] = useState(readSignedOut); // do not sign in by itself on a remembered device
  const [notice, setNotice] = useState('');
  const tried = useRef(false);

  const signInAgain = useCallback(async () => {
    try {
      await resume().unwrap();
      setNotice('');
    } catch (problem) {
      setNotice(errorMessage(problem));
    }
    refetch();
  }, [resume, refetch]);

  useEffect(() => {
    if (!me || me.signedIn || !me.remembered || askFirst || tried.current) return;
    tried.current = true;
    signInAgain();
  }, [me, askFirst, signInAgain]);

  const onSignedIn = useCallback(() => {
    try { sessionStorage.removeItem(SIGNED_OUT); } catch { /* only means it asks again */ }
    setNotice('');
    refetch();
  }, [refetch]);

  const onEnded = useCallback(message => {
    try { if (!message) sessionStorage.setItem(SIGNED_OUT, '1'); } catch { /* as above */ }
    setAskFirst(true);
    setNotice(message || '');
    refetch();
  }, [refetch]);

  if (me?.signedIn) return <AdminDashboard remembered={me.remembered} onEnded={onEnded} />;
  if (!me && !error) return null;
  if (resuming || (me?.remembered && !askFirst && !notice)) return <p className="wrap sample" role="status" style={{ paddingTop: 40 }}>Signing in on this device…</p>;
  return <AdminLogin notice={error ? errorMessage(error) : notice} remembered={!!me?.remembered} onContinue={signInAgain} onSignedIn={onSignedIn} />;
}

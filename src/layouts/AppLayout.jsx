import { useEffect } from 'react';
import { useDispatch } from 'react-redux';
import { Link, Outlet, useLocation, useNavigate } from 'react-router';
import GlobalSearch from '../components/header/GlobalSearch.jsx';
import Notifications from '../components/header/Notifications.jsx';
import Logo from '../components/Logo.jsx';
import Sidebar from '../components/sidebar/Sidebar.jsx';
import { ToastProvider, useToast } from '../context/ToastContext.jsx';
import { errorMessage, infopadApi, useLogoutMutation, useWorkspaceQuery } from '../store/api.js';
import { importLegacy } from '../store/importLegacy.js';
import { hasUnsaved, keepDraft, saveEverything } from '../store/unsaved.js';

export default function AppLayout({ user }) {
  return (
    <div id="app">
      <ToastProvider><Frame user={user} /></ToastProvider>
    </div>
  );
}

function Frame({ user }) {
  const { pathname } = useLocation();
  const writing = pathname === '/new-note';
  const onePage = writing || pathname === '/trash' || pathname.startsWith('/note/'); // phones leave out the categories here
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const toast = useToast();
  const [logout] = useLogoutMutation();
  const { isSuccess, error, refetch } = useWorkspaceQuery();

  useEffect(() => {
    if (!isSuccess) return;
    dispatch(importLegacy(user)).then(
      n => n && toast(`Moved ${n} ${n === 1 ? 'note' : 'notes'} from this browser to your account`),
      () => toast('Some older notes in this browser could not be moved yet. We will try again next time.'),
    );
  }, [isSuccess, user, dispatch, toast]);

  // The browser asks before closing the tab while something is not saved yet.
  useEffect(() => {
    const onLeave = e => { if (hasUnsaved()) e.preventDefault(); };
    window.addEventListener('beforeunload', onLeave);
    return () => window.removeEventListener('beforeunload', onLeave);
  }, []);

  async function onLogout() {
    if (!(await saveEverything()) && !window.confirm('Your last changes are not saved yet. Log out anyway and lose them?')) return;
    try {
      await logout().unwrap();
    } catch (problem) {
      return toast(errorMessage(problem)); // still logged in, so do not pretend otherwise
    }
    keepDraft(null); // the next person must not find it
    await dispatch(infopadApi.util.upsertQueryData('me', undefined, null));
    navigate('/login');
  }

  return (
    <div className="wrap">
      <div className="appbar">
        <Logo />
        {isSuccess && <><GlobalSearch /><Notifications /></>}
        {!writing && <Link className="btn" to="/new-note">+ New<span className="wide"> note</span></Link>}
        <button className="btn ghost" type="button" onClick={onLogout}>Log out</button>
      </div>
      {isSuccess ? (
        <div className={onePage ? 'shell one' : 'shell'}>
          <Sidebar />
          <div className="mainc"><Outlet /></div>
        </div>
      ) : (
        <div className="band" role="status">
          {error
            ? <div className="empty-b"><b>Your notes could not be loaded.</b><p className="sample">{errorMessage(error)}</p><button type="button" className="btn sm" onClick={refetch}>Try again</button></div>
            : <p className="sample">Loading your notes…</p>}
        </div>
      )}
    </div>
  );
}

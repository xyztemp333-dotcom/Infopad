import { useEffect } from 'react';
import { useDispatch } from 'react-redux';
import { Link, Outlet, useLocation, useNavigate } from 'react-router';
import Icon from '../components/Icon.jsx';
import Logo from '../components/Logo.jsx';
import Sidebar from '../components/sidebar/Sidebar.jsx';
import { ToastProvider, useToast } from '../context/ToastContext.jsx';
import { errorMessage, infopadApi, useLogoutMutation, useWorkspaceQuery } from '../store/api.js';
import { importLegacy } from '../store/importLegacy.js';

export default function AppLayout({ user }) {
  return (
    <div id="app">
      <ToastProvider><Frame user={user} /></ToastProvider>
    </div>
  );
}

function Frame({ user }) {
  const writing = useLocation().pathname === '/new-note';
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

  async function onLogout() {
    try {
      await logout().unwrap();
    } catch (problem) {
      return toast(errorMessage(problem)); // still logged in, so do not pretend otherwise
    }
    navigate('/login');
    dispatch(infopadApi.util.upsertQueryData('me', undefined, null));
  }

  return (
    <div className="wrap">
      <div className="appbar">
        <Logo />
        <label className="search"><Icon name="search" /><input type="search" placeholder="Search notes" aria-label="Search notes" /></label>
        {!writing && <Link className="btn" to="/new-note">+ New note</Link>}
        <button className="btn ghost" type="button" onClick={onLogout}>Log out</button>
      </div>
      {isSuccess ? (
        <div className="shell">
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

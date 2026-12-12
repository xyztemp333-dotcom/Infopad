import { lazy, Suspense, useEffect } from 'react';
import { useDispatch } from 'react-redux';
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router';
import Retry from './components/Retry.jsx';
import AppLayout from './layouts/AppLayout.jsx';
import AuthPage from './pages/AuthPage.jsx';
import BoardPage from './pages/BoardPage.jsx';
import LandingPage from './pages/LandingPage.jsx';
import NotePage from './pages/NotePage.jsx';
import OverviewPage from './pages/OverviewPage.jsx';
import TrashPage from './pages/TrashPage.jsx';
import { infopadApi, useMeQuery } from './store/api.js';

const AdminPage = lazy(() => import('./pages/AdminPage.jsx')); // only the super admin ever downloads it

function useScrollOnNavigate() {
  const { key, hash } = useLocation();
  useEffect(() => {
    const target = hash && document.getElementById(hash.slice(1));
    if (target) target.scrollIntoView();
    else window.scrollTo(0, 0);
  }, [key, hash]);
}

/** Shows the app to logged-in people and the login page to everyone else. */
function Private({ onLogin }) {
  const { data: user, isLoading, isError, isFetching, refetch } = useMeQuery();
  if (isLoading) return null;
  if (isError) return <Retry onRetry={refetch} busy={isFetching} />;
  return user ? <AppLayout key={user} user={user} /> : <AuthPage mode="login" onLogin={onLogin} />;
}

/** The home, login and sign-up pages. Someone who is still logged in goes straight to their notes. */
function Public({ needsServer = false, children }) {
  const { data: user, isLoading, isError, isFetching, refetch } = useMeQuery();
  if (isLoading) return null;
  if (isError && needsServer) return <Retry onRetry={refetch} busy={isFetching} />;
  return user ? <Navigate to="/overview" replace /> : children;
}

export default function App() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  useScrollOnNavigate();

  const onLogin = async username => {
    await dispatch(infopadApi.util.upsertQueryData('me', undefined, username));
    navigate('/overview');
  };

  return (
    <>
      <div className="bgfx" aria-hidden="true"><i /><i /><i /><i /></div>
      <Routes>
        <Route path="/" element={<Public><LandingPage /></Public>} />
        <Route path="/login" element={<Public needsServer><AuthPage mode="login" onLogin={onLogin} /></Public>} />
        <Route path="/signup" element={<Public needsServer><AuthPage mode="signup" onLogin={onLogin} /></Public>} />
        <Route path="/manage" element={<Suspense fallback={null}><AdminPage /></Suspense>} />
        <Route element={<Private onLogin={onLogin} />}>
          <Route path="/overview" element={<OverviewPage />} />
          <Route path="/new-note" element={<NotePage key={location.key} />} />
          <Route path="/note/:id" element={<NotePage key={location.key} />} />
          <Route path="/trash" element={<TrashPage />} />
          <Route path="/board/*" element={<BoardPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}

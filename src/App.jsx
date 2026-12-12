import { lazy, Suspense, useEffect } from 'react';
import { useDispatch } from 'react-redux';
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router';
import AppLayout from './layouts/AppLayout.jsx';
import AuthPage from './pages/AuthPage.jsx';
import BoardPage from './pages/BoardPage.jsx';
import LandingPage from './pages/LandingPage.jsx';
import NewNotePage from './pages/NewNotePage.jsx';
import OverviewPage from './pages/OverviewPage.jsx';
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
  const { data: user, isLoading } = useMeQuery();
  if (isLoading) return null;
  return user ? <AppLayout key={user} user={user} /> : <AuthPage mode="login" onLogin={onLogin} />;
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
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<AuthPage mode="login" onLogin={onLogin} />} />
        <Route path="/signup" element={<AuthPage mode="signup" onLogin={onLogin} />} />
        <Route path="/manage" element={<Suspense fallback={null}><AdminPage /></Suspense>} />
        <Route element={<Private onLogin={onLogin} />}>
          <Route path="/overview" element={<OverviewPage />} />
          <Route path="/new-note" element={<NewNotePage key={location.key} />} />
          <Route path="/board/*" element={<BoardPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}

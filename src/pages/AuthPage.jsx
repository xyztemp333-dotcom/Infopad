import { Link, useLocation } from 'react-router';
import Footer from '../components/Footer.jsx';
import Icon from '../components/Icon.jsx';
import Logo from '../components/Logo.jsx';
import LoginForm from '../components/auth/LoginForm.jsx';
import SignupForm from '../components/auth/SignupForm.jsx';

export default function AuthPage({ mode, onLogin }) {
  // `slide` picks the card animation; `created` is the username that was just registered.
  const { slide = '', created } = useLocation().state || {};
  return (
    <div id="site">
      <header className="ahead">
        <div className="wrap">
          <Logo />
          <Link className="back" to="/"><Icon name="back" size={14} stroke={2.2} />Back to home</Link>
        </div>
      </header>
      <section className="auth">
        <div id="login" key={mode} className={`card ${slide}`}>
          {mode === 'login' ? <LoginForm created={created} onLogin={onLogin} /> : <SignupForm />}
        </div>
      </section>
      <Footer />
    </div>
  );
}

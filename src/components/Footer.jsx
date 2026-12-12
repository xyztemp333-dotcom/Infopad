import { Link } from 'react-router';

export default function Footer() {
  return (
    <footer>
      <div className="wrap">
        <span>Copyright © <Link className="yr" to="/manage" tabIndex={-1}>2026</Link> InfoPad. Sample content shown for preview.</span>
        <span><Link to="/">Privacy</Link><Link to="/">Terms</Link><Link to="/">Contact</Link><Link to="/manage">Admin</Link></span>
      </div>
    </footer>
  );
}

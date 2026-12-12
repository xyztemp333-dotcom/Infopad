import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import Icon from '../Icon.jsx';
import Logo from '../Logo.jsx';

const LINKS = [['categories', 'Categories'], ['reminders', 'Reminders'], ['checklists', 'Checklists'], ['how', 'How it works']];

export default function GlobalNav() {
  const navRef = useRef(null);
  const pillRef = useRef(null);
  const [section, setSection] = useState(null); // the section being read
  const [hover, setHover] = useState(null);
  const target = hover || section;

  useEffect(() => {
    const io = new IntersectionObserver(
      entries => entries.forEach(e => e.isIntersecting && setSection(e.target.id)),
      { rootMargin: '-45% 0px -50% 0px' },
    );
    LINKS.forEach(([id]) => io.observe(document.getElementById(id)));
    return () => io.disconnect();
  }, []);

  // The pill slides under the hovered link, or the current section's link.
  useLayoutEffect(() => {
    const place = () => {
      const link = target && navRef.current.querySelector(`[href="#${target}"]`);
      const pill = pillRef.current.style;
      pill.opacity = link ? 1 : 0;
      if (link) {
        pill.left = link.offsetLeft + 'px';
        pill.width = link.offsetWidth + 'px';
      }
    };
    place();
    window.addEventListener('resize', place);
    return () => window.removeEventListener('resize', place);
  }, [target]);

  return (
    <header className="gnav">
      <div className="wrap">
        <Logo />
        <nav className="links" aria-label="Main" ref={navRef} onMouseLeave={() => setHover(null)}>
          <span className="pill" aria-hidden="true" ref={pillRef} />
          {LINKS.map(([id, label], i) => (
            <a key={id} href={`#${id}`} className={id === section ? 'on' : undefined} style={{ '--d': i + 1 }}
              onMouseEnter={() => setHover(id)} onFocus={() => setHover(id)} onBlur={() => setHover(null)}>{label}</a>
          ))}
        </nav>
        <div className="end">
          <Link className="loginbtn" to="/login" style={{ '--d': 5 }}><span>Log in</span><Icon name="arrowRight" size={14} stroke={2.4} /></Link>
        </div>
      </div>
    </header>
  );
}

const initials = m =>
  m.split('@')[0].replace(/[^a-z]/gi, ' ').trim().split(/\s+/).map(x => x[0]).join('').slice(0, 2).toUpperCase() || '?';
const hue = m => [...m].reduce((sum, c) => sum + c.charCodeAt(0), 0) % 360;

export default function Avatar({ email, size }) {
  return (
    <span className="av" title={email} style={{ '--h': hue(email), ...(size && { width: size, height: size, fontSize: size * 0.4 }) }}>
      {initials(email)}
    </span>
  );
}

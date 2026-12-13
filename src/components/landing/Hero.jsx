import Icon from '../Icon.jsx';

const RAIL = [['#8e8e93', 'All notes', 48], ['#0a66e8', 'Work', 18], ['#f5a623', 'Personal', 12], ['#a259e6', 'Ideas', 9], ['#34a853', 'Shopping', 5], ['#e8467c', 'Finance', 4]];
const tint = c => ({ background: `light-dark(color-mix(in srgb,${c} 62%,transparent),color-mix(in srgb,${c} 24%,#14161f))` });

const Note = ({ color, category, title, children }) => (
  <div className="pn" style={tint(color)}><small>{category}</small><b>{title}</b>{children}</div>
);

export default function Hero() {
  return (
    <section className="hero">
      <div className="wrap">
        <div className="eyebrow">InfoPad</div>
        <h1>Every note in its place. Every reminder on time.</h1>
        <p className="lead">InfoPad sorts your notes into categories, keeps your checklists tidy and reminds you before things slip, all from one calm overview.</p>
        <div className="cta"><a className="more" href="#categories">See what it can do</a></div>
      </div>
      <div className="wrap">
        <div className="shot" aria-label="Preview of the InfoPad notes board" role="img">
          <div className="rail">
            <b>Categories</b>
            {RAIL.map(([color, name, n], i) => (
              <span key={name} className={i ? undefined : 'on'}><i className="dot" style={{ background: color }} />{name}<em>{n}</em></span>
            ))}
          </div>
          <div className="board">
            <h3>All notes</h3>
            <Note color="#fff3b0" category="Personal" title="Weekend plan">Visit grandparents, clean the room, movie night.</Note>
            <Note color="#dbe7ff" category="Work" title="Sprint goals">
              <div className="ck2"><i className="box on"><Icon name="check" size={12} stroke={3} color="#fff" /></i><s>Login flow</s></div>
              <div className="ck2"><i className="box" />Fix search</div>
            </Note>
            <Note color="#d6f3e2" category="Finance" title="Electricity bill">Due on the 10th.<br /><span className="tag"><Icon name="clock" size={12} stroke={2.4} />Tomorrow, 9 AM</span></Note>
            <Note color="#ece3ff" category="Ideas" title="App ideas">Colour tags, dark mode, share a note.</Note>
            <Note color="#ffe0ea" category="Shopping" title="Groceries">Milk, rice, dal, vegetables, tea.</Note>
            <Note color="#fff3b0" category="Personal" title="Books to read">Atomic Habits, Deep Work.</Note>
          </div>
        </div>
      </div>
    </section>
  );
}

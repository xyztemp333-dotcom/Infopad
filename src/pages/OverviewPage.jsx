import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router';
import Icon from '../components/Icon.jsx';
import NoteCard from '../components/NoteCard.jsx';
import { useNow } from '../hooks/useNow.js';
import { useWorkspace } from '../hooks/useWorkspace.js';
import { boardUrl, childrenOf, colorOf, countNotes, display, topLevel } from '../lib/categories.js';
import { overdue, reminderTime, upcoming } from '../lib/reminders.js';
import { checkToggled } from '../store/uiSlice.js';

const Stat = ({ label, value, note }) => <div className="stat"><div className="l">{label}</div><div className="v">{value}</div><div className="s">{note}</div></div>;

export default function OverviewPage() {
  const { user, cats, notes } = useWorkspace();
  const dispatch = useDispatch();
  const checks = useSelector(state => state.ui.checks);
  const tops = topLevel(cats).map(({ path }) => ({ path, count: countNotes(notes, path), subs: childrenOf(cats, path).length }));
  const biggest = Math.max(1, ...tops.map(c => c.count));
  const subs = cats.length - tops.length;
  const now = useNow();
  const next = upcoming(notes, now);
  const late = overdue(notes, now);
  const reminders = [...late.slice(0, 3), ...next].slice(0, 6);

  return (
    <div className="band" id="ov" style={{ paddingTop: 28 }}>
      <h1 style={{ fontSize: 'clamp(28px,3.4vw,40px)' }}>Hi {user}, here's your overview</h1>
      <p className="sample">Checklist points are sample data for now.</p>
      <div className="grid4">
        <Stat label="Total notes" value={notes.length} note={'All written by you'} />
        <Stat label="Categories" value={tops.length} note={subs ? `plus ${subs} sub-categories` : tops.length ? 'Ready to use' : 'Create one from New note'} />
        <Stat label="Upcoming reminders" value={next.length} note={late.length ? `${late.length} overdue` : next.length ? `Next: ${reminderTime(next[0].remindAt, now)}` : 'Add one from any note'} />
        <Stat label="Open checklist points" value={checks.filter(c => !c[1]).length} note={`of ${checks.length} total`} />
      </div>
      <div className="grid3">
        <section className="panel">
          <h3>Notes by category</h3>
          {tops.length ? tops.map(c => (
            <div key={c.path}>
              <Link className="row catrow" to={boardUrl(c.path)}>
                <span>{c.path}{c.subs > 0 && <> <span className="sample">· {c.subs} sub</span></>}</span><span className="sample">{c.count} notes</span>
              </Link>
              <div className="bar"><i style={{ width: `${(c.count / biggest) * 100}%`, background: colorOf(cats, c.path) }} /></div>
            </div>
          )) : <p className="sample">No categories yet. Click New note and type one.</p>}
        </section>
        <section className="panel">
          <h3>Upcoming reminders</h3>
          {reminders.length ? reminders.map(n => (
            <Link className="rem" key={n.id} to={`/note/${n.id}`}>
              <Icon name="clock" size={18} /><div>{n.title || 'Untitled'}<small>{display(n.category)}</small><small className={n.remindAt <= now ? 'late' : 'soon'}>{reminderTime(n.remindAt, now)}</small></div>
            </Link>
          )) : <p className="sample">No reminders yet. Open a note and pick a date and time.</p>}
        </section>
        <section className="panel">
          <h3>Checklist points</h3>
          {checks.map(([text, done], i) => (
            <label key={text} className={done ? 'ck done' : 'ck'}><input type="checkbox" checked={done} onChange={() => dispatch(checkToggled(i))} /><span>{text}</span></label>
          ))}
        </section>
      </div>
      <h3 style={{ fontSize: 20, marginTop: 32 }}>Recent notes</h3>
      <div className="recent">
        {notes.length ? notes.slice(0, 8).map(n => <NoteCard key={n.id} note={n} />) : <p className="sample">No notes yet. Click New note to write your first one.</p>}
      </div>
    </div>
  );
}

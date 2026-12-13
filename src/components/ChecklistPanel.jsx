import { useState } from 'react';
import { useDispatch } from 'react-redux';
import { Link } from 'react-router';
import { useToast } from '../context/ToastContext.jsx';
import { tickPoint } from '../store/actions.js';
import { errorMessage } from '../store/api.js';

const NOTES = 5;
const POINTS = 6;

/** Checklists from the person's own notes, as [{ note, points }]. Ticking a point saves it in its note. */
export default function ChecklistPanel({ checklists }) {
  const dispatch = useDispatch();
  const toast = useToast();
  const [waiting, setWaiting] = useState({}); // ticks that are still being saved, as { key: done }

  async function tick(key, note, index, { text, done }) {
    setWaiting(all => ({ ...all, [key]: !done }));
    try {
      await dispatch(tickPoint(note.id, index, text, !done));
    } catch (error) {
      toast(errorMessage(error));
    }
    setWaiting(({ [key]: _, ...rest }) => rest);
  }

  const isOpen = ({ points }) => points.some(p => !p.done);
  const sorted = [...checklists].sort((a, b) => isOpen(b) - isOpen(a) || b.note.createdAt - a.note.createdAt);
  return (
    <section className="panel">
      <h3>Checklist points</h3>
      {sorted.slice(0, NOTES).map(({ note, points }) => (
        <div className="cl" key={note.id}>
          <Link to={`/note/${note.id}`}>{note.title || 'Untitled'}</Link>
          {points.slice(0, POINTS).map((point, i) => {
            const key = `${note.id}:${i}`;
            const done = waiting[key] ?? point.done;
            return (
              <label key={key} className={done ? 'ck done' : 'ck'}>
                <input type="checkbox" checked={done} disabled={key in waiting} onChange={() => tick(key, note, i, point)} /><span>{point.text}</span>
              </label>
            );
          })}
          {points.length > POINTS && <Link className="sample" to={`/note/${note.id}`}>{points.length - POINTS} more in this note</Link>}
        </div>
      ))}
      {sorted.length > NOTES && <p className="sample">{sorted.length - NOTES} more {sorted.length - NOTES === 1 ? 'note has' : 'notes have'} a checklist.</p>}
      {!sorted.length && <p className="sample">No checklist points yet. Open a note, choose Checklist and they show up here.</p>}
    </section>
  );
}

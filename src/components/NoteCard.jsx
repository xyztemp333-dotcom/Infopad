import { Link } from 'react-router';
import { useNoteActions } from '../hooks/useNoteActions.js';
import { useNow } from '../hooks/useNow.js';
import { useWorkspace } from '../hooks/useWorkspace.js';
import { tintOf } from '../lib/categories.js';
import { checklistOf } from '../lib/notes.js';
import { reminderTime } from '../lib/reminders.js';
import Avatar from './Avatar.jsx';
import Crumbs from './Crumbs.jsx';
import Icon from './Icon.jsx';

/** The whole card opens the note. The delete button sits above that link. */
export default function NoteCard({ note }) {
  const { cats } = useWorkspace();
  const { trash } = useNoteActions();
  const now = useNow();
  const [done, total] = checklistOf(note);
  const title = note.title || 'Untitled';
  return (
    <article className="nc" style={{ background: tintOf(cats, note.category) }}>
      <small><Crumbs path={note.category} /></small>
      <b><Link className="cover" to={`/note/${note.id}`}>{title}</Link></b>
      <div className="nb">{note.text}</div>
      <div className="badges">
        {note.remindAt && <span className={note.remindAt <= now ? 'tdone late' : 'tdone'}><Icon name="clock" size={11} stroke={2.4} /> {reminderTime(note.remindAt, now)}</span>}
        {total > 0 && <span className="tdone">{done}/{total} done</span>}
        {note.voices.length > 0 && <span className="tdone"><Icon name="voice" size={11} stroke={2.4} /> {note.voices.length} voice</span>}
        {note.collaborators.length > 0 && <span className="avs sm">{note.collaborators.slice(0, 3).map(c => <Avatar key={c.email} email={c.email} size={22} />)}</span>}
      </div>
      <button type="button" className="ndel" aria-label={`Move ${title} to Trash`} title="Move to Trash" onClick={() => trash(note)}><Icon name="trash" /></button>
    </article>
  );
}

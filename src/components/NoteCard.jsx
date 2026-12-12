import { useWorkspace } from '../hooks/useWorkspace.js';
import { tintOf } from '../lib/categories.js';
import { checklistOf } from '../lib/notes.js';
import Avatar from './Avatar.jsx';
import Crumbs from './Crumbs.jsx';
import Icon from './Icon.jsx';

export default function NoteCard({ note }) {
  const { cats } = useWorkspace();
  const [done, total] = checklistOf(note);
  return (
    <article className="nc" style={{ background: tintOf(cats, note.category) }}>
      <small><Crumbs path={note.category} /></small>
      <b>{note.title || 'Untitled'}</b>
      <div className="nb">{note.text}</div>
      <div className="badges">
        {total > 0 && <span className="tdone">{done}/{total} done</span>}
        {note.voices.length > 0 && <span className="tdone"><Icon name="voice" size={11} stroke={2.4} /> {note.voices.length} voice</span>}
        {note.collaborators.length > 0 && <span className="avs sm">{note.collaborators.slice(0, 3).map(c => <Avatar key={c.email} email={c.email} size={22} />)}</span>}
      </div>
    </article>
  );
}

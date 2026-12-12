import { Link } from 'react-router';
import { useWorkspace } from '../../hooks/useWorkspace.js';
import { boardUrl, childrenOf, colorOf, nameOf } from '../../lib/categories.js';
import { checklistTotal } from '../../lib/notes.js';
import NoteCard from '../NoteCard.jsx';
import ProgressRing from './ProgressRing.jsx';

/** A sub-category on the board. `general` is the column for notes directly in the open category. */
export default function BoardColumn({ path, notes, general = false }) {
  const { cats } = useWorkspace();
  const [done, total] = checklistTotal(notes);
  const children = general ? [] : childrenOf(cats, path);
  return (
    <section className="col" style={{ '--cat': colorOf(cats, path) }}>
      <header>
        {general ? <span className="cn">General</span> : <Link className="cn" to={boardUrl(path)}>{nameOf(path)}</Link>}
        <span className="sample">{notes.length}</span>
        <ProgressRing done={done} total={total} />
      </header>
      {children.length > 0 && <div className="minis">{children.map(c => <Link key={c} className="mini" to={boardUrl(c)}>{nameOf(c)}</Link>)}</div>}
      <div className="cards">
        {notes.length ? notes.map(n => <NoteCard key={n.id} note={n} />) : <p className="sample" style={{ margin: '4px 2px' }}>No notes yet.</p>}
      </div>
      <Link className="addn" style={{ display: 'flex', alignItems: 'center', textDecoration: 'none' }} to="/new-note" state={{ category: path }}>+ Add note</Link>
    </section>
  );
}

import { Link } from 'react-router';
import ConfirmButton from '../components/ConfirmButton.jsx';
import Crumbs, { Separator } from '../components/Crumbs.jsx';
import { useNoteActions } from '../hooks/useNoteActions.js';
import { useNow } from '../hooks/useNow.js';
import { useWorkspace } from '../hooks/useWorkspace.js';
import { tintOf } from '../lib/categories.js';
import { DAY } from '../lib/reminders.js';
import { TRASH_DAYS } from '../../shared/rules.js';

const days = n => `${n} ${n === 1 ? 'day' : 'days'}`;

export default function TrashPage() {
  const { cats, trash } = useWorkspace();
  const actions = useNoteActions();
  const now = useNow();
  const list = trash.filter(n => n.deletedAt + TRASH_DAYS * DAY > now);
  return (
    <section id="trash" className="band" style={{ paddingTop: 24 }}>
      <nav className="bc" aria-label="Breadcrumb"><Link to="/overview">Overview</Link><Separator />Trash</nav>
      <div className="bhead plain">
        <div><h1>Trash</h1><p className="sample">Deleted notes stay here for {TRASH_DAYS} days. Until then you can restore them. After that they are deleted for good.</p></div>
        {list.length > 0 && <div className="bact"><ConfirmButton className="btn warn sm" ask="Click again to empty" onConfirm={actions.emptyTrash}>Empty Trash</ConfirmButton></div>}
      </div>
      {list.map(n => {
        const left = Math.max(1, Math.ceil((n.deletedAt + TRASH_DAYS * DAY - now) / DAY));
        const ago = Math.max(0, Math.floor((now - n.deletedAt) / DAY));
        return (
          <article key={n.id} className="tr" style={{ background: tintOf(cats, n.category) }}>
            <div className="tx">
              <small><Crumbs path={n.category} /></small>
              <b>{n.title || 'Untitled'}</b>
              <div className="nb">{n.text.slice(0, 200)}</div>
              <p className="sample">Deleted {ago ? `${days(ago)} ago` : 'today'} <span className={left <= 3 ? 'left soon' : 'left'}>{days(left)} left</span></p>
            </div>
            <div className="acts">
              <button type="button" className="btn sm" onClick={() => actions.restore(n)}>Restore</button>
              <ConfirmButton className="btn warn sm" ask="Click again to delete" onConfirm={() => actions.destroy(n)}>Delete forever</ConfirmButton>
            </div>
          </article>
        );
      })}
      {!list.length && <div className="empty-b"><b>Trash is empty.</b><p className="sample">Notes you delete wait here for {TRASH_DAYS} days.</p></div>}
    </section>
  );
}

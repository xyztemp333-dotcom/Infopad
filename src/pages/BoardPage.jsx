import { useEffect } from 'react';
import { useSelector } from 'react-redux';
import { Link, Navigate } from 'react-router';
import BoardColumn from '../components/board/BoardColumn.jsx';
import ProgressRing from '../components/board/ProgressRing.jsx';
import Crumbs, { Separator } from '../components/Crumbs.jsx';
import NoteCard from '../components/NoteCard.jsx';
import SmartSuggestions from '../components/SmartSuggestions.jsx';
import { useBoardPath } from '../hooks/useBoardPath.js';
import { useTree, useWorkspace } from '../hooks/useWorkspace.js';
import { MAX_DEPTH, boardUrl, childrenOf, colorOf, countNotes, depth, getCategory, nameOf, notesUnder, parentOf, remapPath } from '../lib/categories.js';
import { checklistTotal } from '../lib/notes.js';
import { count } from '../lib/text.js';

export default function BoardPage() {
  const { cats } = useWorkspace();
  const lastMove = useSelector(state => state.ui.lastMove);
  const path = useBoardPath();
  if (path && getCategory(cats, path)) return <Board key={path} path={path} />;
  // The open category may just have been moved: follow it to its new address.
  const moved = path && lastMove && remapPath(path, lastMove);
  return <Navigate to={moved && getCategory(cats, moved) ? boardUrl(moved) : '/overview'} replace />;
}

function Board({ path }) {
  const { cats, notes } = useWorkspace();
  const { expand, reveal, startAdding, move } = useTree();
  const children = childrenOf(cats, path);
  const inside = notesUnder(notes, path);
  const direct = notes.filter(n => n.category === path);
  const [done, total] = checklistTotal(inside);
  const name = nameOf(path);
  const parent = parentOf(path);
  const canNest = depth(path) < MAX_DEPTH;

  useEffect(() => {
    reveal(path);
    expand(path);
  }, [path, reveal, expand]);

  const addSub = <button type="button" className="btn ghost sm" onClick={() => startAdding(path)}>+ Sub-category</button>;

  return (
    <section id="board" className="band" style={{ paddingTop: 24 }}>
      <nav className="bc" aria-label="Breadcrumb"><Link to="/overview">Overview</Link><Separator /><Crumbs path={path} link /></nav>
      <div className="bhead" style={{ '--cat': colorOf(cats, path) }}>
        <div>
          <h1>{name}</h1>
          <p className="sample">
            {count(countNotes(notes, path), 'note')}
            {children.length > 0 && ` · ${count(children.length, 'sub-category', 'sub-categories')}`}
            {total > 0 && ` · ${done}/${total} checklist points done`}
          </p>
        </div>
        <div className="bact">
          {total > 0 && <ProgressRing done={done} total={total} />}
          {parent && <button type="button" className="btn ghost sm" onClick={() => move(path, parentOf(parent))}>Move out of {nameOf(parent)}</button>}
          {canNest && addSub}
          <Link className="btn sm" to="/new-note" state={{ category: path }}>+ New note here</Link>
        </div>
      </div>
      <SmartSuggestions path={path} hideAdded />
      {children.length > 0 ? (
        <div className="cols">
          {direct.length > 0 && <BoardColumn path={path} notes={direct} general />}
          {children.map(c => <BoardColumn key={c} path={c} notes={notesUnder(notes, c)} />)}
          {canNest && <div className="col ghost">{addSub}</div>}
        </div>
      ) : inside.length > 0 ? (
        <div className="recent">{inside.map(n => <NoteCard key={n.id} note={n} />)}</div>
      ) : (
        <div className="empty-b"><b>Nothing here yet.</b><p className="sample">Write a note in {name}, or split it into sub-categories.</p></div>
      )}
    </section>
  );
}

import { Link } from 'react-router';
import { useTree, useWorkspace } from '../../hooks/useWorkspace.js';
import { useBoardPath } from '../../hooks/useBoardPath.js';
import { MAX_DEPTH, boardUrl, childrenOf, colorOf, countNotes, depth, nameOf } from '../../lib/categories.js';
import Icon from '../Icon.jsx';
import CategoryAdder from './CategoryAdder.jsx';

/** One level of the tree: the rows under `parent`, plus the name box when adding here. */
export default function CategoryTree({ parent, drag }) {
  const { cats } = useWorkspace();
  const { adding, open } = useTree();
  const showRows = parent === '' || open[parent];
  return (
    <>
      {adding === parent && <CategoryAdder parent={parent} />}
      {showRows && childrenOf(cats, parent).map(p => <CategoryRow key={p} path={p} drag={drag} />)}
    </>
  );
}

function CategoryRow({ path, drag }) {
  const { cats, notes } = useWorkspace();
  const { adding, open, toggle, startAdding } = useTree();
  const current = useBoardPath() === path;
  const level = depth(path);
  const name = nameOf(path);
  const hasChildren = childrenOf(cats, path).length > 0;
  const isOpen = !!open[path];
  const classes = [current && 'cur', drag.dragging === path && 'dragging'].filter(Boolean).join(' ');

  return (
    <li data-path={path} draggable className={classes || undefined}>
      <div className={drag.over === path ? 'ti over' : 'ti'} style={{ '--lv': level - 1 }}>
        {hasChildren ? (
          <button type="button" className={isOpen ? 'car open' : 'car'} aria-expanded={isOpen} aria-label={`${isOpen ? 'Collapse' : 'Expand'} ${name}`} onClick={() => toggle(path)}>
            <Icon name="caret" size={12} stroke={3} />
          </button>
        ) : <span className="car" />}
        <Link to={boardUrl(path)} aria-current={current ? 'page' : undefined}>
          <i className="dot" style={{ background: colorOf(cats, path), opacity: [1, 0.7, 0.45][level - 1] }} />
          <span className="nm">{name}</span><em>{countNotes(notes, path)}</em>
        </Link>
        {level < MAX_DEPTH && <button type="button" className="addsub" aria-label={`Add sub-category to ${name}`} title="Add sub-category" onClick={() => startAdding(path)}>+</button>}
      </div>
      {((hasChildren && isOpen) || adding === path) && <ul><CategoryTree parent={path} drag={drag} /></ul>}
    </li>
  );
}

import { Link } from 'react-router';
import { useTree, useWorkspace } from '../../hooks/useWorkspace.js';
import { OUTSIDE, useCategoryDrag } from '../../hooks/useCategoryDrag.js';
import Icon from '../Icon.jsx';
import CategoryTree from './CategoryTree.jsx';

export default function Sidebar() {
  const { cats, trash } = useWorkspace();
  const { adding, startAdding, move } = useTree();
  const drag = useCategoryDrag(move);
  return (
    <aside className="side" id="side" aria-label="Categories" onDragStart={drag.onDragStart}>
      <Link className="sidelink" to="/overview"><Icon name="grid" />Overview</Link>
      <Link className="sidelink" to="/trash"><Icon name="trash" />Trash{trash.length > 0 && <span className="sample">{trash.length}</span>}</Link>
      <div className="sidehead"><span>Categories</span><button type="button" aria-label="New category" title="New category" onClick={() => startAdding('')}>+</button></div>
      <ul className="tree" id="tree" role="list">
        {cats.length || adding === '' ? <CategoryTree parent="" drag={drag} /> : <li className="sample" style={{ padding: '8px 10px' }}>No categories yet.</li>}
      </ul>
      <div className={drag.over === OUTSIDE ? 'outzone over' : 'outzone'} aria-hidden="true"><Icon name="arrowUp" />Drop outside to make it a main category</div>
      <p className="sidetip">Drag a category onto another to put it inside, or drag it out to make it a main category.</p>
    </aside>
  );
}

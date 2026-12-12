import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { useToast } from '../../context/ToastContext.jsx';
import { useTree, useWorkspace } from '../../hooks/useWorkspace.js';
import { boardUrl, display, findCategory, nameOf, similarSibling } from '../../lib/categories.js';
import { SEP, capSegment, cleanPath, rewriteInput } from '../../lib/text.js';
import { errorMessage } from '../../store/api.js';

export default function CategoryAdder({ parent }) {
  const { cats, ensureCategory } = useWorkspace();
  const { expand, stopAdding } = useTree();
  const toast = useToast();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [lookalike, setLookalike] = useState(null); // a similar name, shown once before creating
  const inputRef = useRef(null);
  const blurTimer = useRef(null);
  const busy = useRef(false);

  useEffect(() => {
    inputRef.current.focus();
    return () => clearTimeout(blurTimer.current);
  }, []);

  async function submit() {
    if (busy.current) return;
    const clean = cleanPath(name).split(SEP).join(' ');
    if (!clean) return stopAdding();
    const path = parent ? parent + SEP + clean : clean;
    const existing = findCategory(cats, path);
    if (existing) {
      stopAdding();
      toast(`${display(existing.path)} already exists`);
      return navigate(boardUrl(existing.path));
    }
    const similar = similarSibling(cats, path);
    if (similar && !lookalike) return setLookalike(similar);
    busy.current = true;
    try {
      await ensureCategory(path);
      stopAdding();
      if (parent) expand(parent);
      toast(`Created ${display(path)}`);
    } catch (error) {
      toast(errorMessage(error));
    }
    busy.current = false;
  }

  function onKeyDown(e) {
    if (e.key === 'Escape') stopAdding();
    if (e.key === 'Enter') {
      e.preventDefault();
      submit();
    }
  }

  return (
    <li className="adder">
      <input ref={inputRef} value={name} autoComplete="off" placeholder={parent ? 'Sub-category name' : 'Category name'}
        aria-label={parent ? `New sub-category in ${parent}` : 'New category'} onKeyDown={onKeyDown}
        onChange={e => { setName(rewriteInput(e.target, capSegment(e.target.value.replace(/^\s+/, '')))); setLookalike(null); }}
        onBlur={() => { if (!name.trim()) blurTimer.current = setTimeout(() => { if (document.activeElement !== inputRef.current) stopAdding(); }, 150); }} />
      <p className="sample" aria-live="polite">{lookalike && <>Similar to <b>{nameOf(lookalike)}</b>. Press Enter again to create anyway.</>}</p>
    </li>
  );
}

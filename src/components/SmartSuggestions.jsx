import { useState } from 'react';
import { useToast } from '../context/ToastContext.jsx';
import { useTree, useWorkspace } from '../hooks/useWorkspace.js';
import { SEP, display, nameOf, suggestChildren } from '../lib/categories.js';
import { burstAt } from '../lib/burst.js';
import { errorMessage } from '../store/api.js';

/** "Planning Marriage?" chips. Give it key={path} so each category starts fresh. */
export default function SmartSuggestions({ path, hideAdded = false }) {
  const { cats, ensureCategory } = useWorkspace();
  const { reveal } = useTree();
  const toast = useToast();
  const [ideas, setIdeas] = useState(() => suggestChildren(cats, path));
  const left = suggestChildren(cats, path);
  if (!ideas.length) return null;

  async function add(name, button) {
    const child = path + SEP + name;
    burstAt(button, 10);
    try {
      await ensureCategory(child);
    } catch (error) {
      return toast(errorMessage(error));
    }
    reveal(path);
    toast(`Added ${display(child)}`);
    if (hideAdded) setTimeout(() => setIdeas(list => list.filter(x => x !== name)), 350);
  }

  return (
    <div className="smart">
      <p><b>Planning {nameOf(path)}?</b> Add sub-categories in one tap.</p>
      <div>
        {ideas.map(name => (left.includes(name)
          ? <button key={name} type="button" className="chip2 add" onClick={e => add(name, e.currentTarget)}><span className="plus">+</span>{name}</button>
          : <button key={name} type="button" className="chip2 add added" disabled>✓ {name}</button>))}
      </div>
    </div>
  );
}

import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { useWorkspace } from '../../hooks/useWorkspace.js';
import { boardUrl, countNotes, display } from '../../lib/categories.js';
import { excerpt, search } from '../../lib/search.js';
import { count } from '../../lib/text.js';
import Icon from '../Icon.jsx';
import Marked from '../Marked.jsx';

const hasKeyboard = !window.matchMedia('(hover:none)').matches;
const isTyping = el => el.closest?.('input,textarea,select,[contenteditable="true"]');

/** Searches every note and category while you type. It runs here, because the server only has encrypted text. */
export default function GlobalSearch() {
  const { cats, notes } = useWorkspace();
  const navigate = useNavigate();
  const boxRef = useRef(null);
  const inputRef = useRef(null);
  const [text, setText] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const query = useDeferredValue(text);
  const results = useMemo(() => search(query, notes, cats), [query, notes, cats]);
  const shown = open && results;

  useEffect(() => {
    const onKey = e => {
      const shortcut = (e.key === '/' && !isTyping(e.target) && !e.ctrlKey && !e.metaKey && !e.altKey) || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k');
      if (!shortcut || document.querySelector('.modal')) return;
      e.preventDefault();
      inputRef.current.focus();
      inputRef.current.select();
    };
    const onPress = e => { if (!boxRef.current.contains(e.target)) setOpen(false); };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPress);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onPress);
    };
  }, []);

  const options = shown ? [
    ...results.notes.map(n => ({ key: n.id, to: `/note/${n.id}`, note: n })),
    ...results.categories.map(c => ({ key: c.id, to: boardUrl(c.path), category: c })),
  ] : [];

  function go(option) {
    setOpen(false);
    setText('');
    setActive(-1);
    inputRef.current.blur();
    navigate(option.to);
  }
  function onKeyDown(e) {
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (step) {
      e.preventDefault();
      setOpen(true);
      if (!options.length) return;
      const next = active < 0 ? (step > 0 ? 0 : options.length - 1) : (active + step + options.length) % options.length;
      setActive(next);
      document.getElementById(`sr${next}`)?.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter') {
      e.preventDefault();
      // Look again: the list on screen can be one letter behind.
      const now = text === query ? null : search(text, notes, cats);
      const first = now ? (now.notes[0] ? { to: `/note/${now.notes[0].id}` } : now.categories[0] && { to: boardUrl(now.categories[0].path) }) : options[Math.max(active, 0)];
      if (first) go(first);
    } else if (e.key === 'Escape') {
      setOpen(false);
      inputRef.current.blur();
    }
  }

  const row = (option, children) => {
    const i = options.indexOf(option);
    return (
      <li key={option.key} id={`sr${i}`} role="option" aria-selected={i === active} className={i === active ? 'on' : undefined} onClick={() => go(option)}>{children}</li>
    );
  };
  const noteRows = options.filter(o => o.note);
  const categoryRows = options.filter(o => o.category);

  return (
    <div className="sbox" ref={boxRef}>
      <label className="search">
        <Icon name="search" />
        <input ref={inputRef} type="search" placeholder={hasKeyboard ? 'Search everything ( / )' : 'Search everything'} aria-label="Search notes and categories" autoComplete="off" spellCheck={false} maxLength={100}
          role="combobox" aria-expanded={!!shown} aria-controls="sres" aria-autocomplete="list" aria-activedescendant={shown && active >= 0 ? `sr${active}` : undefined}
          value={text} onChange={e => { setText(e.target.value); setOpen(true); setActive(-1); }} onFocus={() => setOpen(true)} onKeyDown={onKeyDown} />
      </label>
      {shown && (
        <div className="sres pop">
          <div id="sres" role="listbox" aria-label="Search results">
            {noteRows.length > 0 && (
              <ul role="group" aria-label="Notes">
                <li className="sh" role="presentation">Notes{results.total > noteRows.length && ` · first ${noteRows.length} of ${results.total}`}</li>
                {noteRows.map(o => row(o, (
                  <><b><Marked text={o.note.title || 'Untitled'} query={query} /></b><small><Marked text={[display(o.note.category), ...matchingPeople(o.note, query), excerpt(o.note.text, query)].filter(Boolean).join(' · ')} query={query} /></small></>
                )))}
              </ul>
            )}
            {categoryRows.length > 0 && (
              <ul role="group" aria-label="Categories">
                <li className="sh" role="presentation">Categories</li>
                {categoryRows.map(o => row(o, <><b><Marked text={display(o.category.path)} query={query} /></b><small>{count(countNotes(notes, o.category.path), 'note')}</small></>))}
              </ul>
            )}
          </div>
          <p role="status" className={options.length ? 'sr-only' : undefined}>{options.length ? `${options.length} results` : `No results for “${query.trim()}”`}</p>
        </div>
      )}
    </div>
  );
}

function matchingPeople(note, query) {
  const list = query.toLowerCase().trim().split(/\s+/);
  const people = note.collaborators.filter(c => list.some(w => c.email.includes(w))).map(c => c.email);
  return people.length ? [`Shared with ${people.join(', ')}`] : [];
}

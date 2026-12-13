import { Fragment, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { useToast } from '../../context/ToastContext.jsx';
import { useLatest } from '../../hooks/useLatest.js';
import { useWorkspace } from '../../hooks/useWorkspace.js';
import { MAX_DEPTH, colorOf, depth, display, getCategory, isUnder, missingLevels, nameOf, resolvePath, segments, similarSibling, topLevel } from '../../lib/categories.js';
import { capPath, cleanPath, norm, rewriteInput, similar } from '../../lib/text.js';
import { errorMessage } from '../../store/api.js';
import SmartSuggestions from '../SmartSuggestions.jsx';

/** Existing categories that match what is typed, then "Create ..." when it is new. */
function buildOptions(cats, text) {
  const typed = cleanPath(text);
  const path = typed && resolvePath(cats, typed);
  if (!path) return cats.slice(0, 8).map(c => ({ path: c.path }));
  const contains = p => norm(p).includes(norm(path)) || norm(nameOf(p)).includes(norm(nameOf(path)));
  const options = cats
    .filter(({ path: p }) => contains(p) || similar(nameOf(p), nameOf(path)))
    .slice(0, 8)
    .map(({ path: p }) => ({ path: p, lookalike: !contains(p) }));
  if (!getCategory(cats, path) && depth(path) <= MAX_DEPTH) options.push({ path, isNew: true });
  return options;
}

/**
 * Type-to-find category box with inline creation.
 * Ref: focus(), fail(message), hasText() and commit(), which resolves to the chosen path or null.
 */
export default function CategoryPicker({ value, onSelect, onClear, ref }) {
  const { cats, ensureCategory } = useWorkspace();
  const toast = useToast();
  const inputRef = useRef(null);
  const blurTimer = useRef(null);
  const creating = useRef(null); // { path, request }
  const [text, setText] = useState(value || '');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [error, setError] = useState('');
  const [lookalike, setLookalike] = useState(null); // { existing, typed }

  const options = open ? buildOptions(cats, text) : [];
  const listOpen = options.length > 0;

  // Follow the parent when the category is moved or preset.
  useEffect(() => {
    if (value) setText(value);
  }, [value]);
  useEffect(() => () => clearTimeout(blurTimer.current), []);

  const close = () => {
    setOpen(false);
    setActive(-1);
  };

  function choose(path, made = 0) {
    setText(path);
    close();
    setLookalike(null);
    setError('');
    if (made) toast(made > 1 ? `Created ${display(path)}` : `Category “${display(path)}” created and saved`);
    onSelect(path);
    return path;
  }
  // Leaving the box and pressing Save can both ask for the same category, so they share one request.
  function create(path) {
    if (creating.current?.path === path) return creating.current.request;
    const request = ensureCategory(path)
      .then(result => choose(result.path, result.made))
      .catch(problem => {
        setError(errorMessage(problem));
        return null;
      })
      .finally(() => { creating.current = null; });
    creating.current = { path, request };
    return request;
  }

  async function commit(input = text) {
    const typed = cleanPath(input);
    if (!typed) return null;
    if (depth(typed) > MAX_DEPTH) {
      setError('Up to 3 levels, like Personal / Marriage / Haldi.');
      return null;
    }
    const path = resolvePath(cats, typed);
    if (path === value) {
      close();
      return path;
    }
    if (getCategory(cats, path)) return choose(path);
    const existing = similarSibling(cats, path);
    if (existing) {
      close();
      setLookalike({ existing, typed: path });
      return null;
    }
    return create(path);
  }

  function pick(option) {
    if (!option.isNew) return choose(option.path);
    setText(option.path);
    return commit(option.path);
  }

  function onChange(e) {
    const next = rewriteInput(e.target, capPath(e.target.value));
    setText(next);
    if (value && cleanPath(next) !== value) onClear();
    setLookalike(null);
    setError('');
    setActive(-1);
    setOpen(true);
  }

  function onKeyDown(e) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const n = (listOpen ? options : buildOptions(cats, text)).length;
      setOpen(true);
      if (n) setActive(e.key === 'ArrowDown' ? (active + 1) % n : (Math.max(active, 0) - 1 + n) % n);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (listOpen && active >= 0) pick(options[active]);
      else commit();
    } else if (e.key === 'Escape') {
      close();
      setLookalike(null);
    }
  }

  // Leaving the box accepts what was typed, unless a "did you mean" question is open.
  const onLeave = useLatest(() => {
    if (document.activeElement === inputRef.current) return;
    close();
    if (text.trim() && !lookalike && resolvePath(cats, cleanPath(text)) !== value) commit();
  });

  useImperativeHandle(ref, () => ({
    commit: () => commit(),
    hasText: () => !!text.trim(),
    focus: () => inputRef.current.focus(),
    fail(message) {
      setError(message);
      inputRef.current.focus();
    },
  }));

  const chip = (path, label, extra) => (
    <button type="button" className={`chip2${extra ? ' sub' : ''}${path === value ? ' on' : ''}`} aria-pressed={path === value} onClick={() => choose(path)}>
      {!extra && <i className="dot" style={{ background: colorOf(cats, path) }} />}{label}
    </button>
  );

  return (
    <div className={value ? 'catbox chosen' : 'catbox'}>
      <label htmlFor="cat" className="lab">Category</label>
      <div className="combo">
        <input id="cat" ref={inputRef} className={error ? 'bad' : undefined} role="combobox" aria-expanded={listOpen} aria-controls="catlist" aria-autocomplete="list"
          aria-describedby="cat-e" aria-activedescendant={listOpen && active >= 0 ? `opt${active}` : undefined} autoComplete="off" spellCheck={false}
          placeholder="Type a category, like Work or Personal / Marriage" value={text} onChange={onChange} onKeyDown={onKeyDown}
          onFocus={() => setOpen(true)} onBlur={() => { blurTimer.current = setTimeout(() => onLeave.current(), 120); }} />
        <ul id="catlist" role="listbox" aria-label="Categories" hidden={!listOpen} style={listOpen ? undefined : { display: 'none' }} onMouseDown={e => e.preventDefault()}>
          {options.map((o, i) => (
            <li key={o.path} role="option" id={`opt${i}`} className={i === active ? 'act' : undefined} aria-selected={i === active} onClick={() => pick(o)}>
              {o.isNew
                ? <><span className="plus">+</span><span>Create “<b>{display(o.path)}</b>”{missingLevels(cats, o.path).length > 1 && <small className="sample"> ({missingLevels(cats, o.path).length} new levels)</small>}</span></>
                : <><i className="dot" style={{ background: colorOf(cats, o.path) }} /><span>{display(o.path)}</span><em>{o.lookalike ? 'Similar, already created' : 'Already created'}</em></>}
            </li>
          ))}
        </ul>
      </div>
      {lookalike && (
        <div className="suggest" role="status">
          <p>You already have <b>{display(lookalike.existing)}</b>. Did you mean that?</p>
          <div>
            <button type="button" className="btn sm" onClick={() => choose(lookalike.existing)}>Use {nameOf(lookalike.existing)}</button>
            <button type="button" className="btn ghost sm" onClick={() => create(lookalike.typed)}>Create “{nameOf(lookalike.typed)}” anyway</button>
          </div>
        </div>
      )}
      <p className="sample cattip">Tip: type <b>Personal / Marriage / Haldi</b> to make sub-categories in one go.</p>
      {value && <SmartSuggestions key={value} path={value} />}
      <p className="ferr" id="cat-e" aria-live="polite">{error}</p>
      <div className="mycats">
        <span className="lab2">Your categories</span>
        <div className="chips2">
          {cats.length ? topLevel(cats).map(({ path: top }) => (
            <div className="cgroup" key={top}>
              {chip(top, top)}
              {cats.filter(c => c.path !== top && isUnder(c.path, top)).map(({ path: p }) => <Fragment key={p}>{chip(p, segments(p).slice(1).join(' › '), true)}</Fragment>)}
            </div>
          )) : <p className="sample" style={{ margin: 0 }}>No categories yet. Type a name above, like Work, and press Enter to create your first one.</p>}
        </div>
      </div>
    </div>
  );
}

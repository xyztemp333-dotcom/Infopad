import { useCallback, useEffect, useRef, useState } from 'react';
import { burst } from '../lib/burst.js';
import { SHORTCUTS, SLASH_ITEMS, activeFormats, applyCommand, inListItem, setLineText } from '../lib/editorCommands.js';
import { useLatest } from './useLatest.js';

const CHECKBOX_WIDTH = 30;

/**
 * Drives the contenteditable note body. The browser owns its content, React only
 * owns what is around it: toolbar state, the selection bubble and the slash menu.
 */
export function useRichText({ onChange, onVoice, onCleared }) {
  const bodyRef = useRef(null);
  const savedRange = useRef(null);
  const wasCleared = useRef(false);
  const callbacks = useLatest({ onChange, onVoice, onCleared });
  const [formats, setFormats] = useState({});
  const [selectionRect, setSelectionRect] = useState(null);
  const [slash, setSlash] = useState(null); // { items, index, rect }
  const [markersOpen, setMarkersOpen] = useState(false);
  const [stats, setStats] = useState({ words: '0 words', todo: '', empty: true });

  const syncToolbar = useCallback(() => {
    const root = bodyRef.current;
    if (!root) return;
    const s = getSelection();
    const inside = root.contains(s.anchorNode);
    if (inside && s.rangeCount) savedRange.current = s.getRangeAt(0).cloneRange();
    setFormats(activeFormats(root));
    setSelectionRect(inside && !s.isCollapsed && s.toString().trim() ? s.getRangeAt(0).getBoundingClientRect() : null);
  }, []);

  useEffect(() => {
    if (!bodyRef.current.firstChild) bodyRef.current.innerHTML = '<p><br></p>';
    const onMouseDown = e => {
      if (!e.target.closest('#marks,[data-cmd=hl]')) setMarkersOpen(false);
      if (!e.target.closest('#slash,#nbody')) setSlash(null);
    };
    document.addEventListener('selectionchange', syncToolbar);
    document.addEventListener('mousedown', onMouseDown);
    return () => {
      document.removeEventListener('selectionchange', syncToolbar);
      document.removeEventListener('mousedown', onMouseDown);
    };
  }, [syncToolbar]);

  const getText = () => bodyRef.current.innerText.trim();

  function changed() {
    const root = bodyRef.current;
    const text = getText();
    const words = text ? text.split(/\s+/).length : 0;
    const items = root.querySelectorAll('ul.todo>li');
    const done = root.querySelectorAll('ul.todo>li.done').length;
    setStats({
      words: `${words} ${words === 1 ? 'word' : 'words'} · ${Math.max(1, Math.round(words / 200))} min read`,
      todo: items.length ? `${done}/${items.length} done` : '',
      empty: !text && !root.querySelector('li,hr,h2,blockquote'),
    });
    const cleared = items.length > 1 && done === items.length;
    if (cleared && !wasCleared.current) {
      const r = items[items.length - 1].getBoundingClientRect();
      burst(r.left + 20, r.top, 26);
      callbacks.current.onCleared();
    }
    wasCleared.current = cleared;
    callbacks.current.onChange();
  }

  function run(cmd) {
    if (cmd === 'voice') return callbacks.current.onVoice();
    bodyRef.current.focus();
    if (savedRange.current) {
      const s = getSelection();
      s.removeAllRanges();
      s.addRange(savedRange.current);
    }
    if (cmd === 'hl') return setMarkersOpen(open => !open);
    applyCommand(bodyRef.current, cmd);
    if (cmd.startsWith('mark:')) setMarkersOpen(false);
    syncToolbar();
    changed();
  }

  function onInput() {
    const node = getSelection().anchorNode;
    const text = (node?.nodeType === Node.TEXT_NODE ? node.textContent : '').replace(/ /g, ' ');
    const shortcut = SHORTCUTS[text];
    if (shortcut && (shortcut === 'hr' || !inListItem(bodyRef.current))) {
      setLineText(bodyRef.current, node, '');
      syncToolbar();
      return run(shortcut);
    }
    const query = text.match(/^\/(\w*)$/)?.[1].toLowerCase();
    const items = query === undefined ? [] : SLASH_ITEMS.filter(o => o[0].toLowerCase().includes(query));
    setSlash(items.length ? { items, index: 0, rect: getSelection().getRangeAt(0).getBoundingClientRect() } : null);
    changed();
  }

  function pickSlash(index) {
    const node = getSelection().anchorNode;
    if (node?.nodeType === Node.TEXT_NODE) setLineText(bodyRef.current, node, node.textContent.replace(/\/\w*$/, ''));
    setSlash(null);
    syncToolbar();
    run(slash.items[index][3]);
  }

  function onKeyDown(e) {
    if (slash) {
      const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
      const n = slash.items.length;
      if (step) {
        e.preventDefault();
        return setSlash({ ...slash, index: (slash.index + step + n) % n });
      }
      if (e.key === 'Enter') {
        e.preventDefault();
        return pickSlash(slash.index);
      }
      if (e.key === 'Escape') return setSlash(null);
    }
    if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'h') {
      e.preventDefault();
      run('mark:#fff27a');
    }
  }

  function onClick(e) {
    const item = e.target.closest('ul.todo>li');
    if (!item) return;
    const r = item.getBoundingClientRect();
    if (e.clientX - r.left >= CHECKBOX_WIDTH) return;
    if (item.classList.toggle('done')) burst(r.left + 11, r.top + 14, 8);
    changed();
  }

  return {
    bodyProps: { ref: bodyRef, onInput, onKeyDown, onClick },
    formats, selectionRect, slash, markersOpen, stats,
    run, pickSlash, getText,
    getHtml: () => bodyRef.current.innerHTML,
    focus: () => bodyRef.current.focus(),
  };
}

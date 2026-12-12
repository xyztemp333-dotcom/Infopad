import { useLayoutEffect, useRef, useState } from 'react';
import { MARKERS, QUICK_TOOLS, TOOLS } from '../../lib/editorCommands.js';
import Icon from '../Icon.jsx';

// Keeps the text selection when a toolbar button is pressed.
const keepSelection = e => e.target.closest('button,li') && e.preventDefault();

function ToolButton({ tool: [icon, label, cmd], on, recording, run }) {
  const [popped, setPopped] = useState(false);
  const classes = ['tb', on && 'on', popped && 'pop', recording && 'rec'].filter(Boolean).join(' ');
  function click(e) {
    const el = e.currentTarget;
    el.classList.remove('pop');
    void el.offsetWidth; // restarts the animation
    el.classList.add('pop');
    setPopped(true);
    run(cmd);
  }
  return <button type="button" className={classes} data-cmd={cmd} aria-label={label} title={label} aria-pressed={!!on} onClick={click}><Icon name={icon} size={20} round /></button>;
}

const MarkerButton = ({ marker: [name, color], run }) => (
  <button type="button" className="mk" style={{ background: color }} aria-label={`${name} highlighter`} title={name} onClick={() => run('mark:' + color)} />
);

export function Dock({ formats, markersOpen, recording, run }) {
  return (
    <div className="dock" id="dock" role="toolbar" aria-label="Formatting" onMouseDown={keepSelection}>
      {TOOLS.map((t, i) => (t === '|'
        ? <span key={i} className="sep" aria-hidden="true" />
        : <ToolButton key={i} tool={t} on={formats[t[2]]} recording={recording && t[2] === 'voice'} run={run} />))}
      {markersOpen && (
        <div className="marks" id="marks">
          {MARKERS.map(m => <MarkerButton key={m[0]} marker={m} run={run} />)}
          <button type="button" className="mk none" aria-label="Remove highlight" title="Remove highlight" onClick={() => run('mark:transparent')} />
        </div>
      )}
    </div>
  );
}

/** Quick styles that float above the selected text. */
export function SelectionBubble({ rect, formats, run }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const el = ref.current;
    el.style.left = Math.max(8, Math.min(innerWidth - el.offsetWidth - 8, rect.left + rect.width / 2 - el.offsetWidth / 2)) + 'px';
    el.style.top = Math.max(8, rect.top - el.offsetHeight - 10) + 'px';
  }, [rect]);
  return (
    <div className="bubble" id="bubble" role="toolbar" aria-label="Quick styles" ref={ref} onMouseDown={keepSelection}>
      {QUICK_TOOLS.map(t => <ToolButton key={t[2]} tool={t} on={formats[t[2]]} run={run} />)}
      {MARKERS.slice(0, 3).map(m => <MarkerButton key={m[0]} marker={m} run={run} />)}
    </div>
  );
}

export function SlashMenu({ items, index, rect, onPick }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const el = ref.current;
    const below = rect.bottom + 8;
    el.style.left = Math.min(innerWidth - 270, rect.left) + 'px';
    el.style.top = (below + 260 > innerHeight ? rect.top - el.offsetHeight - 8 : below) + 'px';
  }, [rect, items]);
  return (
    <ul className="slash" id="slash" role="listbox" aria-label="Insert block" ref={ref} onMouseDown={keepSelection}>
      {items.map(([name, hint, icon], i) => (
        <li key={name} role="option" className={i === index ? 'act' : undefined} aria-selected={i === index} onClick={() => onPick(i)}>
          <span className="si"><Icon name={icon} size={20} round /></span><span><b>{name}</b><small>{hint}</small></span>
        </li>
      ))}
    </ul>
  );
}

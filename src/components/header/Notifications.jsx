import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { useToast } from '../../context/ToastContext.jsx';
import { useLatest } from '../../hooks/useLatest.js';
import { useNoteActions } from '../../hooks/useNoteActions.js';
import { useNow } from '../../hooks/useNow.js';
import { useWorkspace } from '../../hooks/useWorkspace.js';
import { colorOf, display } from '../../lib/categories.js';
import { isUnread, notifications, reminderTime } from '../../lib/reminders.js';
import Icon from '../Icon.jsx';

/** The bell: reminders that are overdue or due within 7 days. It also announces each one when its time comes. */
export default function Notifications() {
  const { cats, notes } = useWorkspace();
  const { read } = useNoteActions();
  const toast = useToast();
  const now = useNow();
  const [open, setOpen] = useState(false);
  const [ringing, setRinging] = useState(false);
  const boxRef = useRef(null);
  const bellRef = useRef(null);
  const checkedAt = useRef(now); // reminders due before InfoPad was opened only show in the list
  const toastRef = useLatest(toast);

  const { key } = useLocation();
  useEffect(() => setOpen(false), [key]);

  const list = notifications(notes, now);
  const unread = list.filter(n => isUnread(n, now));

  useEffect(() => {
    const due = notes.filter(n => n.remindAt && n.remindAt > checkedAt.current && n.remindAt <= now);
    checkedAt.current = now;
    if (!due.length) return;
    toastRef.current(due.length === 1 ? `Reminder: ${due[0].title || 'Untitled'} (${display(due[0].category)})` : `${due.length} reminders are due`, {
      time: 10_000, action: 'Show', onAction: () => setOpen(true),
    });
    setRinging(true);
  }, [notes, now, toastRef]);

  useEffect(() => {
    if (!open) return;
    const onPress = e => { if (!boxRef.current.contains(e.target)) setOpen(false); };
    const onKey = e => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      bellRef.current.focus();
    };
    document.addEventListener('pointerdown', onPress);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPress);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div className="bellw" ref={boxRef}>
      <button type="button" ref={bellRef} className={ringing ? 'bell ring' : 'bell'} aria-label={`Notifications, ${unread.length} unread`} aria-expanded={open} aria-controls="bellp"
        onClick={() => setOpen(!open)} onAnimationEnd={() => setRinging(false)}>
        <Icon name="bell" size={20} />
        {unread.length > 0 && <span className="bdg" aria-hidden="true">{unread.length > 9 ? '9+' : unread.length}</span>}
      </button>
      {open && (
        <div className="bellp pop" id="bellp">
          <div className="bph"><b>Notifications</b>{unread.length > 0 && <button type="button" className="lnk" onClick={() => read(unread)}>Mark all as read</button>}</div>
          {list.length ? (
            <ul>
              {list.map(n => {
                const late = n.remindAt <= now;
                const isNew = isUnread(n, now);
                return (
                  <li key={n.id}>
                    <Link className={isNew ? 'bi un' : 'bi'} to={`/note/${n.id}`} onClick={() => { setOpen(false); if (isNew) read([n]); }}>
                      <span className="ic" style={{ background: colorOf(cats, n.category) }}><Icon name={late ? 'alert' : 'clock'} size={18} stroke={2.4} round /></span>
                      <span className="bt"><b>{n.title || 'Untitled'}</b><small>{display(n.category)}</small><small className={late ? 'late' : undefined}>{reminderTime(n.remindAt, now)}</small></span>
                      {isNew && <i className="dot" role="img" aria-label="Unread" />}
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : <p className="sample">No reminders in the next 7 days. Add a date and time to a note and it shows up here.</p>}
        </div>
      )}
    </div>
  );
}

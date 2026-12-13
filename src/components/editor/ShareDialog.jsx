import { useEffect, useRef, useState } from 'react';
import { useToast } from '../../context/ToastContext.jsx';
import { burstAt } from '../../lib/burst.js';
import { gmailUrl, isEmail } from '../../lib/mail.js';
import { useCountUseMutation } from '../../store/api.js';
import Avatar from '../Avatar.jsx';

/** `note` is { title, body, category, voiceCount }; collaborators are { email, role: 'edit' | 'view' }. */
export default function ShareDialog({ note, owner, collaborators, onCollaborators, onClose }) {
  const toast = useToast();
  const [countUse] = useCountUseMutation(); // an anonymous total for the super admin
  const toRef = useRef(null);
  const listRef = useRef(null);
  const [to, setTo] = useState('');
  const [message, setMessage] = useState('');
  const [sendError, setSendError] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('edit');
  const [inviteError, setInviteError] = useState('');
  const count = useRef(collaborators.length);

  useEffect(() => toRef.current.focus(), []);
  useEffect(() => {
    if (collaborators.length > count.current) burstAt(listRef.current.lastElementChild, 10);
    count.current = collaborators.length;
  }, [collaborators.length]);

  function openGmail(e) {
    if (isEmail(to.trim())) {
      countUse('gmail');
      return toast(`Gmail draft opened for ${to.trim()}`);
    }
    e.preventDefault();
    setSendError('Enter a valid email, like name@gmail.com');
    toRef.current.focus();
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(note.title + '\n\n' + note.body);
      toast('Note text copied');
      countUse('copy');
    } catch {
      toast('Copy was blocked here');
    }
  }

  function invite() {
    const m = email.trim().toLowerCase();
    if (!isEmail(m)) return setInviteError('Enter a valid email to invite.');
    if (collaborators.some(c => c.email === m)) return setInviteError('Already a collaborator.');
    onCollaborators([...collaborators, { email: m, role }]);
    setEmail('');
    setInviteError('');
    toast(`${m} added as collaborator`);
  }

  return (
    <div className="modal" id="share" onClick={e => e.target === e.currentTarget && onClose()} onKeyDown={e => e.key === 'Escape' && onClose()}>
      <div className="sheet" role="dialog" aria-modal="true" aria-labelledby="sht">
        <div className="shead"><h2 id="sht">Share this note</h2><button type="button" className="vdel" aria-label="Close" onClick={onClose}>×</button></div>
        <section>
          <h3>Send by Gmail</h3>
          <label className="lab" htmlFor="sto">Their Gmail address</label>
          <input id="sto" ref={toRef} className="sin" type="email" placeholder="name@gmail.com" autoComplete="email" value={to} onChange={e => { setTo(e.target.value); setSendError(''); }} />
          <label className="lab" htmlFor="smsg" style={{ marginTop: 12 }}>Message (optional)</label>
          <input id="smsg" className="sin" placeholder="Hey, here are the Haldi plans" value={message} onChange={e => { setMessage(e.target.value); setSendError(''); }} />
          <p className="ferr" aria-live="polite">{sendError}</p>
          <div className="srow">
            <a className="btn" href={gmailUrl({ ...note, to: to.trim(), message: message.trim() })} target="_blank" rel="noopener" onClick={openGmail}>Open Gmail draft</a>
            <button type="button" className="btn ghost" onClick={copy}>Copy note text</button>
          </div>
          <p className="sample">Opens a ready-to-send email in Gmail with the note inside. Voice notes can't ride along in a link yet; the full app will email them directly.</p>
        </section>
        <section>
          <h3>Collaborators</h3>
          <div className="srow">
            <input className="sin" type="email" placeholder="Add people by email" aria-label="Collaborator email" style={{ flex: '1 1 220px', width: 'auto' }} value={email}
              onChange={e => setEmail(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); invite(); } }} />
            <select className="sin" aria-label="Access" style={{ flex: 'none', width: 'auto' }} value={role} onChange={e => setRole(e.target.value)}>
              <option value="edit">Can edit</option><option value="view">Can view</option>
            </select>
            <button type="button" className="btn" onClick={invite}>Invite</button>
          </div>
          <p className="ferr" aria-live="polite">{inviteError}</p>
          <ul className="clist" ref={listRef}>
            <li><span className="av me">You</span><span className="cm">{owner}<small>Owner</small></span></li>
            {collaborators.map(c => (
              <li key={c.email}>
                <Avatar email={c.email} /><span className="cm">{c.email}<small>Invited</small></span>
                <select aria-label={`Access for ${c.email}`} value={c.role} onChange={e => onCollaborators(collaborators.map(x => (x === c ? { ...c, role: e.target.value } : x)))}>
                  <option value="edit">Can edit</option><option value="view">Can view</option>
                </select>
                <button type="button" className="vdel" aria-label={`Remove ${c.email}`} onClick={() => onCollaborators(collaborators.filter(x => x !== c))}>×</button>
              </li>
            ))}
          </ul>
          <p className="sample">Invites are saved with the note. No email is sent, and collaborators cannot open the note yet.</p>
        </section>
      </div>
    </div>
  );
}

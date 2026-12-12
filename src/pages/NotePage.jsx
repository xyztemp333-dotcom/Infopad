import { useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router';
import Avatar from '../components/Avatar.jsx';
import Crumbs from '../components/Crumbs.jsx';
import CategoryPicker from '../components/editor/CategoryPicker.jsx';
import ReminderField from '../components/editor/ReminderField.jsx';
import ShareDialog from '../components/editor/ShareDialog.jsx';
import { Dock, SelectionBubble, SlashMenu } from '../components/editor/Toolbars.jsx';
import VoiceNotes from '../components/editor/VoiceNotes.jsx';
import Icon from '../components/Icon.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useAutosave } from '../hooks/useAutosave.js';
import { useLatest } from '../hooks/useLatest.js';
import { useNoteActions } from '../hooks/useNoteActions.js';
import { useRichText } from '../hooks/useRichText.js';
import { useVoiceNotes } from '../hooks/useVoiceNotes.js';
import { useTree, useWorkspace } from '../hooks/useWorkspace.js';
import { colorOf, getCategory, remapPath, tintOf } from '../lib/categories.js';
import { dateTime } from '../lib/reminders.js';
import { reloadWorkspace } from '../store/actions.js';
import { errorMessage } from '../store/api.js';
import { isSaving, savesDone, takeDraft } from '../store/unsaved.js';

/** /new-note, or /note/:id for a saved one. */
export default function NotePage() {
  const { id } = useParams();
  const { notes } = useWorkspace();
  const [ready, setReady] = useState(() => !isSaving());
  const [reloads, setReloads] = useState(0);
  const note = notes.find(n => n.id === id);

  // The note may have been closed a moment ago. Wait until that save is done, so it opens with the latest text.
  useEffect(() => {
    let left = false;
    if (!ready) savesDone().then(() => !left && setReady(true));
    return () => { left = true; };
  }, [ready]);

  if (!ready) return <p className="sample" role="status" style={{ padding: '28px 0' }}>Saving your last changes…</p>;
  if (id && !note) return <Navigate to="/overview" replace />;
  return <Editor key={reloads} note={note} onReload={() => setReloads(n => n + 1)} />;
}

function StatusLine({ status, onOverwrite, onReload }) {
  if (status.kind === 'conflict') {
    return (
      <span className="sample late" role="alert">This note was changed somewhere else.{' '}
        <button type="button" className="lnk" onClick={onReload}>Load that version</button>{' '}
        <button type="button" className="lnk" onClick={onOverwrite}>Keep mine</button>
      </span>
    );
  }
  const text = {
    idle: '', waiting: 'Pick a category and your note saves by itself.', saving: 'Saving…', problem: status.text, saved: status.at && `Saved · ${dateTime(status.at)}`,
  }[status.kind];
  return <span className={status.kind === 'problem' ? 'sample late' : 'sample'} role="status">{text}</span>;
}

function Editor({ note, onReload }) {
  const { user, cats } = useWorkspace();
  const dispatch = useDispatch();
  const actions = useNoteActions();
  const lastMove = useSelector(state => state.ui.lastMove);
  const { reveal } = useTree();
  const toast = useToast();
  const navigate = useNavigate();
  const asked = useLocation().state?.category; // set by "New note here" on a board
  const [start] = useState(() => {
    if (note) return { ...note, voices: note.voices.map(v => ({ ...v, key: v.id })) };
    return { title: '', text: '', html: '', collaborators: [], remindAt: null, voices: [], ...takeDraft(), category: asked && getCategory(cats, asked) ? asked : null };
  });
  const [preset] = useState(start.category);

  const [category, setCategory] = useState(preset);
  const [title, setTitle] = useState(start.title);
  const [remindAt, setRemindAt] = useState(start.remindAt);
  const [hint, setHint] = useState('');
  const [saving, setSaving] = useState(false);
  const [collaborators, setCollaborators] = useState(start.collaborators);
  const [sharing, setSharing] = useState(null); // a snapshot of the note while the dialog is open
  const pickerRef = useRef(null);
  const titleRef = useRef(null);
  const shareRef = useRef(null);
  const seenMove = useRef(lastMove);

  const touchedRef = useRef(null);
  const touched = () => touchedRef.current();
  const voice = useVoiceNotes({ initial: start.voices, toast, onChange: touched });
  const text = useRichText({ initial: start, onChange: touched, onVoice: voice.start, onCleared: () => toast('Checklist cleared. Main character energy.') });

  const fields = useLatest({ category, title, collaborators, remindAt, voices: voice.voices });
  const { getContent } = text;
  const [getDraft] = useState(() => () => ({ ...fields.current, ...getContent() }));
  const autosave = useAutosave({
    note, getDraft,
    // The address follows the new note without reopening the editor, so refreshing the page finds it.
    onCreated: id => {
      if (location.pathname === '/new-note') history.replaceState(history.state, '', `/note/${id}`);
    },
  });
  const isSaved = !!note || !!autosave.savedId();
  useEffect(() => {
    touchedRef.current = () => {
      setHint('');
      autosave.touched();
    };
  });

  const isDraft = !note && (!!start.title || !!start.text || start.voices.length > 0);
  useEffect(() => { if (isDraft) touchedRef.current(); }, [isDraft]);

  useEffect(() => {
    if (preset) reveal(preset);
    if (note) return; // reading comes first, and on a phone focus would open the keyboard
    if (preset) titleRef.current.focus();
    else pickerRef.current.focus();
  }, [note, preset, reveal]);

  // Keep writing in the same category when it is dragged somewhere else.
  useEffect(() => {
    if (lastMove === seenMove.current) return;
    seenMove.current = lastMove;
    setCategory(c => remapPath(c, lastMove));
  }, [lastMove]);

  function select(path) {
    reveal(path);
    if (!note) titleRef.current.focus();
    if (path === category) return;
    setCategory(path);
    touched();
  }

  async function save() {
    if (saving) return;
    let c = category;
    if (!c) {
      if (!pickerRef.current.hasText()) return pickerRef.current.fail('Choose or create a category first.');
      c = await pickerRef.current.commit();
      if (!c) return;
      fields.current = { ...fields.current, category: c }; // the screen updates a moment later
    }
    const draft = getDraft();
    if (!isSaved && !draft.title.trim() && !draft.text && !draft.voices.length) {
      setHint('Write something or add a voice note before saving.');
      return text.focus();
    }
    setSaving(true);
    const result = await autosave.save();
    setSaving(false);
    if (result === 'clean' || result === 'saved') {
      navigate('/overview');
      toast(`Saved in ${c}. Future you says thanks.`);
    } else if (result !== 'incomplete' && !result.failed) toast(errorMessage(result));
  }

  /** Saves first, so Trash has the latest text. */
  async function remove() {
    setSaving(true);
    await autosave.save();
    await autosave.discard();
    const id = autosave.savedId();
    if (id && await actions.trash({ id, title: title.trim() })) navigate('/overview');
    else setSaving(false);
  }

  async function reload() {
    setSaving(true);
    try {
      await dispatch(reloadWorkspace());
      await autosave.discard();
      if (note) onReload();
      else navigate(`/note/${autosave.savedId()}`, { replace: true });
    } catch (error) {
      toast(errorMessage(error));
    }
    setSaving(false);
  }

  const openShare = () => setSharing({ title: title.trim() || 'Untitled note', body: getContent().text, category, voiceCount: voice.voices.length });
  const closeShare = () => {
    setSharing(null);
    shareRef.current.focus();
  };

  return (
    <>
      <section id="editor" className="band" aria-labelledby="edt"
        style={{ paddingTop: 24, ...(category && { '--cat': colorOf(cats, category), '--catSoft': tintOf(cats, category) }) }}>
        <div className="edhead">
          <Link className="back" to="/overview"><Icon name="back" size={14} stroke={2.2} />Overview</Link>
          {hint ? <span className="sample late" role="status">{hint}</span> : <StatusLine status={autosave.status} onOverwrite={autosave.overwrite} onReload={reload} />}
          <span className="avs">
            {collaborators.slice(0, 4).map(c => <Avatar key={c.email} email={c.email} />)}
            {collaborators.length > 4 && <span className="av more">+{collaborators.length - 4}</span>}
          </span>
          <button className="btn ghost" type="button" ref={shareRef} onClick={openShare}><Icon name="share" />Share</button>
          <button className="btn" type="button" onClick={save} disabled={saving}>{saving ? 'Saving' : 'Save note'}</button>
        </div>
        <h1 id="edt" style={{ fontSize: 'clamp(28px,3.4vw,40px)', margin: '8px 0 24px' }}>{isSaved ? 'Edit note' : 'New note'}</h1>
        <CategoryPicker ref={pickerRef} value={category} onSelect={select} onClear={() => setCategory(null)} />
        <ReminderField value={remindAt} onChange={t => { setRemindAt(t); touched(); }} />
        <div className="pad">
          <div className="padtop">
            <span className="selcat">{category ? <><i className="dot" style={{ background: colorOf(cats, category) }} /><span><Crumbs path={category} link /></span></> : 'No category yet'}</span>
            <span className="todoc">{text.stats.todo}</span>
          </div>
          <input id="ntitle" ref={titleRef} placeholder="Give it a title" maxLength={200} aria-label="Note title" autoComplete="off" value={title} onChange={e => { setTitle(e.target.value); touched(); }} />
          <div id="nbody" className={text.stats.empty ? 'rte empty' : 'rte'} contentEditable role="textbox" aria-multiline="true" aria-label="Note text"
            data-ph="Spill it here. Type / for blocks, or try - for bullets and [] for a checklist." {...text.bodyProps} />
          <VoiceNotes voice={voice} />
          <div className="padfoot"><span>{text.stats.words}</span><span className="tip">Select text for quick styles</span></div>
        </div>
        <div className="edbar">
          <div className="edfoot">
            {isSaved && <button type="button" className="btn warn" onClick={remove} disabled={saving}><Icon name="trash" />Delete</button>}
            <span className="sample">Autosave is on</span>
            <button className="btn" type="button" onClick={save} disabled={saving}>{saving ? 'Saving' : 'Save note'}</button>
          </div>
          <Dock formats={text.formats} markersOpen={text.markersOpen} recording={voice.seconds !== null} run={text.run} />
        </div>
        {text.selectionRect && <SelectionBubble rect={text.selectionRect} formats={text.formats} run={text.run} />}
        {text.slash && <SlashMenu {...text.slash} onPick={text.pickSlash} />}
      </section>
      {sharing && <ShareDialog note={sharing} owner={user} collaborators={collaborators} onCollaborators={list => { setCollaborators(list); touched(); }} onClose={closeShare} />}
    </>
  );
}

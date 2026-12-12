import { useEffect, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { Link, useLocation, useNavigate } from 'react-router';
import Avatar from '../components/Avatar.jsx';
import Crumbs from '../components/Crumbs.jsx';
import CategoryPicker from '../components/editor/CategoryPicker.jsx';
import ShareDialog from '../components/editor/ShareDialog.jsx';
import { Dock, SelectionBubble, SlashMenu } from '../components/editor/Toolbars.jsx';
import VoiceNotes from '../components/editor/VoiceNotes.jsx';
import Icon from '../components/Icon.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useRichText } from '../hooks/useRichText.js';
import { useVoiceNotes } from '../hooks/useVoiceNotes.js';
import { useTree, useWorkspace } from '../hooks/useWorkspace.js';
import { colorOf, getCategory, remapPath, tintOf } from '../lib/categories.js';
import { errorMessage } from '../store/api.js';

export default function NewNotePage() {
  const { user, cats, saveNote } = useWorkspace();
  const lastMove = useSelector(state => state.ui.lastMove);
  const { reveal } = useTree();
  const toast = useToast();
  const navigate = useNavigate();
  const asked = useLocation().state?.category; // set by "New note here" on a board
  const [preset] = useState(asked && getCategory(cats, asked) ? asked : null);

  const [category, setCategory] = useState(preset);
  const [title, setTitle] = useState('');
  const [status, setStatus] = useState('');
  const [saving, setSaving] = useState(false);
  const [collaborators, setCollaborators] = useState([]);
  const [sharing, setSharing] = useState(null); // a snapshot of the note while the dialog is open
  const pickerRef = useRef(null);
  const titleRef = useRef(null);
  const shareRef = useRef(null);
  const seenMove = useRef(lastMove);

  const touched = () => setStatus('Not saved yet');
  const voice = useVoiceNotes({ toast, onChange: touched });
  const text = useRichText({ onChange: touched, onVoice: voice.start, onCleared: () => toast('Checklist cleared. Main character energy.') });

  useEffect(() => {
    if (preset) {
      reveal(preset);
      titleRef.current.focus();
    } else pickerRef.current.focus();
  }, [preset, reveal]);

  // Keep writing in the same category when it is dragged somewhere else.
  useEffect(() => {
    if (lastMove === seenMove.current) return;
    seenMove.current = lastMove;
    setCategory(c => remapPath(c, lastMove));
  }, [lastMove]);

  function select(path) {
    setCategory(path);
    reveal(path);
    titleRef.current.focus();
  }

  async function save() {
    if (saving) return;
    let c = category;
    if (!c) {
      if (!pickerRef.current.hasText()) return pickerRef.current.fail('Choose or create a category first.');
      c = await pickerRef.current.commit();
      if (!c) return;
    }
    const t = title.trim();
    const b = text.getText();
    if (!t && !b && !voice.voices.length) {
      setStatus('Write something or add a voice note before saving.');
      return text.focus();
    }
    setSaving(true);
    try {
      const lost = await saveNote({ category: c, title: t, text: b, html: text.getHtml(), voices: voice.voices, collaborators });
      navigate('/overview');
      toast(lost ? `Saved in ${c}, but ${lost} voice ${lost === 1 ? 'note' : 'notes'} could not be uploaded.` : `Saved in ${c}. Future you says thanks.`);
    } catch (error) {
      setSaving(false);
      setStatus('Not saved');
      toast(errorMessage(error));
    }
  }

  const openShare = () => setSharing({ title: title.trim() || 'Untitled note', body: text.getText(), category, voiceCount: voice.voices.length });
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
          <span className="sample" aria-live="polite">{status}</span>
          <span className="avs">
            {collaborators.slice(0, 4).map(c => <Avatar key={c.email} email={c.email} />)}
            {collaborators.length > 4 && <span className="av more">+{collaborators.length - 4}</span>}
          </span>
          <button className="btn ghost" type="button" ref={shareRef} onClick={openShare}><Icon name="share" />Share</button>
          <button className="btn" type="button" onClick={save} disabled={saving}>{saving ? 'Saving' : 'Save note'}</button>
        </div>
        <h1 id="edt" style={{ fontSize: 'clamp(28px,3.4vw,40px)', margin: '8px 0 24px' }}>New note</h1>
        <CategoryPicker ref={pickerRef} value={category} onSelect={select} onClear={() => setCategory(null)} />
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
        <Dock formats={text.formats} markersOpen={text.markersOpen} recording={voice.seconds !== null} run={text.run} />
        {text.selectionRect && <SelectionBubble rect={text.selectionRect} formats={text.formats} run={text.run} />}
        {text.slash && <SlashMenu {...text.slash} onPick={text.pickSlash} />}
      </section>
      {sharing && <ShareDialog note={sharing} owner={user} collaborators={collaborators} onCollaborators={setCollaborators} onClose={closeShare} />}
    </>
  );
}

import { useEffect, useRef, useState } from 'react';
import { useDispatch } from 'react-redux';
import { useToast } from '../context/ToastContext.jsx';
import { saveNote } from '../store/actions.js';
import { errorMessage } from '../store/api.js';
import { keepDraft, openEditor, trackSave } from '../store/unsaved.js';
import { useLatest } from './useLatest.js';

const PAUSE = 2000; // after typing stops
const RETRY = 5000;

const codeOf = error => error?.data?.error?.code;
/** No answer, or the server has a problem of its own. Trying again later can work. */
const isTemporary = error => typeof error?.status !== 'number' || error.status >= 500 || error.status === 429;
const isEmpty = d => !d.title.trim() && !d.text && !d.voices.length;

/**
 * Saves the open note by itself. `getDraft` returns what is in the editor now:
 * { category, title, text, html, collaborators, remindAt, voices }.
 * Changes are sent one at a time, and whatever is left is saved when the editor closes.
 */
export function useAutosave({ note, getDraft, onCreated }) {
  const dispatch = useDispatch();
  const toast = useToast();
  const callbacks = useLatest({ getDraft, onCreated });
  // kind: idle, waiting (for a category), saving, saved, problem or conflict
  const [status, setStatus] = useState(note ? { kind: 'saved', at: note.updatedAt } : { kind: 'idle' });
  const [saver] = useState(() => createSaver({ note, dispatch, toast, setStatus, callbacks }));

  useEffect(() => {
    const close = saver.open();
    const onHide = () => document.visibilityState === 'hidden' && saver.flush();
    document.addEventListener('visibilitychange', onHide);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      close();
    };
  }, [saver]);

  return { status, touched: saver.touched, save: saver.flush, overwrite: saver.overwrite, discard: saver.discard, savedId: saver.savedId };
}

function createSaver({ note, dispatch, toast, setStatus, callbacks }) {
  let id = note?.id;
  let version = note?.version;
  let categoryId = note?.categoryId; // where it was last saved, for when the category box is being changed
  let onServer = new Set(note?.voices.map(v => v.id));
  const uploadedAs = new Map(); // clip key -> id on the server
  let dirty = false;
  let conflict = false;
  let running = null;
  let timer;

  const schedule = ms => {
    clearTimeout(timer);
    timer = setTimeout(flush, ms);
  };

  function touched() {
    dirty = true;
    if (conflict) return;
    setStatus({ kind: 'saving' });
    schedule(PAUSE);
  }

  /** Returns 'clean', 'saved', 'incomplete' (no category, or nothing written yet) or the error. */
  async function flush() {
    clearTimeout(timer);
    while (running) await running;
    if (!dirty) return 'clean';
    if (conflict) return { data: { error: { code: 'changed' } } };
    const draft = callbacks.current.getDraft();
    if (!id && isEmpty(draft)) {
      dirty = false;
      setStatus({ kind: 'idle' });
      return 'incomplete';
    }
    if (!draft.category && !categoryId) {
      setStatus({ kind: 'waiting' });
      return 'incomplete';
    }
    running = send(draft);
    return running;
  }

  async function send({ voices, title, ...draft }) {
    dirty = false;
    setStatus({ kind: 'saving' });
    const clips = voices.map(v => ({ ...v, id: v.id ?? uploadedAs.get(v.key) }));
    const kept = new Set(clips.map(v => v.id));
    const removedVoices = [...onServer].filter(v => !kept.has(v));
    const isNew = !id;
    try {
      const { note: saved, uploaded, failed } = await dispatch(saveNote({ ...draft, title: title.trim(), id, version, categoryId, voices: clips, removedVoices }));
      ({ id, version, categoryId } = saved);
      uploaded.forEach(v => uploadedAs.set(v.key, v.id));
      onServer = new Set([...clips.map(v => v.id).filter(Boolean), ...uploaded.map(v => v.id)]);
      if (isNew) callbacks.current.onCreated(id);
      if (failed) dirty = true; // the next save tries those clips again
      if (failed) setStatus({ kind: 'problem', text: `Saved, but ${failed} voice ${failed === 1 ? 'note' : 'notes'} could not be uploaded.` });
      else setStatus(dirty ? { kind: 'saving' } : { kind: 'saved', at: saved.updatedAt });
      if (dirty && !failed) schedule(PAUSE);
      return failed ? { failed } : 'saved';
    } catch (error) {
      dirty = true;
      if (codeOf(error) === 'changed') {
        conflict = true;
        setStatus({ kind: 'conflict' });
      } else {
        setStatus({ kind: 'problem', text: `Not saved. ${errorMessage(error)}` });
        if (isTemporary(error)) schedule(RETRY);
      }
      return error;
    } finally {
      running = null;
    }
  }

  /** After a conflict: keep what is in this editor. */
  function overwrite() {
    conflict = false;
    version = null;
    return flush();
  }

  /** The editor has closed. Nothing written may get lost, so this keeps trying. */
  async function finish() {
    const draft = callbacks.current.getDraft();
    for (;;) {
      const result = await flush();
      clearTimeout(timer);
      if (result === 'clean' || result === 'saved') return;
      if (result === 'incomplete') {
        if (isEmpty(draft)) return;
        keepDraft(draft);
        return toast('Your new note is kept as a draft. Open New note to pick a category.', { time: 6000 });
      }
      if (result.failed) return toast(`Your note is saved, but ${result.failed} voice ${result.failed === 1 ? 'note' : 'notes'} could not be uploaded.`, { time: 6000 });
      if (codeOf(result) === 'changed' || (id && codeOf(result) === 'not_found')) {
        // It was changed or deleted on another device. Both versions are kept.
        id = undefined;
        conflict = false;
        onServer = new Set();
        const { getDraft } = callbacks.current;
        callbacks.current = { getDraft: () => ({ ...getDraft(), title: `${getDraft().title.trim() || 'Untitled'} (copy)`.slice(0, 200), voices: getDraft().voices.filter(v => v.blob) }), onCreated: () => {} };
        toast('This note was changed somewhere else, so your version is saved as a copy.', { time: 6000 });
      } else if (isTemporary(result)) {
        toast('Your last changes are not saved yet. Trying again…', { time: RETRY });
        await new Promise(resolve => setTimeout(resolve, RETRY));
      } else {
        return toast(`Your last changes could not be saved. ${errorMessage(result)}`, { time: 10_000 });
      }
    }
  }

  return {
    touched, flush, overwrite,
    savedId: () => id,
    /** Stops saving, because the note is being deleted or loaded again. */
    async discard() {
      clearTimeout(timer);
      dirty = false;
      await running;
      clearTimeout(timer);
      dirty = false;
    },
    open() {
      const close = openEditor({ isDirty: () => dirty || !!running, flush });
      return () => {
        close();
        clearTimeout(timer);
        if (dirty || running) trackSave(finish());
      };
    },
  };
}

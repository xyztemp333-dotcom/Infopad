import { checkMove, getCategory, segments } from '../lib/categories.js';
import { withPoint } from '../lib/notes.js';
import { infopadApi } from './api.js';
import { selectCats } from './selectors.js';
import { categoryMoved, expanded } from './uiSlice.js';
import { savesDone, trackSave } from './unsaved.js';

/* Changes to categories and notes. Each one saves to the server first, then updates the store.
   They throw when saving fails: show errorMessage(error). */

const send = (dispatch, endpoint, args) => dispatch(infopadApi.endpoints[endpoint].initiate(args, { track: false })).unwrap();
const patch = change => infopadApi.util.updateQueryData('workspace', undefined, change);

/** Creates any missing levels. Returns { path, made }, where made is how many are new. */
export const ensureCategory = path => async (dispatch, getState) => {
  if (getCategory(selectCats(getState()), path)) return { path, made: 0 };
  const { id, created } = await send(dispatch, 'addCategory', segments(path));
  dispatch(patch(draft => {
    const known = new Set(draft.categories.map(c => c.id));
    draft.categories.push(...created.filter(c => !known.has(c.id)));
  }));
  return { path: selectCats(getState()).find(c => c.id === id)?.path ?? path, made: created.length };
};

/** dst '' makes it a main category. Returns false when there was nothing to do. */
export const moveCategory = (src, dst) => async (dispatch, getState) => {
  const cats = selectCats(getState());
  const move = checkMove(cats, src, dst);
  if (!move) return false;
  const { categories } = await send(dispatch, 'moveCategory', { id: getCategory(cats, src).id, parentId: dst ? getCategory(cats, dst).id : null });
  dispatch(categoryMoved(move));
  dispatch(patch(draft => { draft.categories = categories; }));
  if (dst) dispatch(expanded(dst));
  return true;
};

/**
 * Saves a new note, or changes the one with `id`. Then uploads voice clips that have no id yet, and removes `removedVoices`.
 * `categoryId` is used when no `category` path is given. `version` is the saved version this was based on, null overwrites whatever is there.
 * Returns { note, uploaded: [{ key, id }], failed }, where failed is how many clips could not be uploaded.
 */
export const saveNote = ({ id, version, category, categoryId, voices, removedVoices = [], ...content }) => async (dispatch, getState) => {
  const body = { ...content, categoryId: getCategory(selectCats(getState()), category)?.id ?? categoryId };
  const saved = id ? await send(dispatch, 'updateNote', { ...body, id, version }) : await send(dispatch, 'addNote', body);
  dispatch(patch(draft => {
    const i = draft.notes.findIndex(n => n.id === saved.id);
    const [before] = i < 0 ? [] : draft.notes.splice(i, 1);
    draft.notes.unshift({ ...saved, voices: before?.voices ?? [] });
  }));

  const changeVoices = change => dispatch(patch(draft => {
    const note = draft.notes.find(n => n.id === saved.id);
    if (note) note.voices = change(note.voices);
  }));
  const uploaded = [];
  let failed = 0;
  for (const { key, blob, duration, peaks } of voices.filter(v => !v.id)) {
    try {
      const clip = await send(dispatch, 'addVoice', { noteId: saved.id, blob, duration, peaks });
      uploaded.push({ key, id: clip.id });
      changeVoices(list => [...list, clip]);
    } catch {
      failed++;
    }
  }
  for (const voiceId of removedVoices) {
    await send(dispatch, 'removeVoice', voiceId).then(() => changeVoices(list => list.filter(v => v.id !== voiceId)), () => {});
  }
  return { note: saved, uploaded, failed };
};

let ticking = Promise.resolve();
/** Ticks one checklist point without opening its note. Ticks are saved one after another, each on top of the last. */
export const tickPoint = (id, index, text, done) => (dispatch, getState) => {
  const before = Promise.all([savesDone(), ticking]);
  const save = before.then(async () => {
    const note = infopadApi.endpoints.workspace.select()(getState()).data?.notes.find(n => n.id === id);
    const html = note && withPoint(note, index, text, done);
    if (!html) return reload(dispatch);
    const { version, categoryId, title, text: body, collaborators, remindAt } = note;
    try {
      await dispatch(saveNote({ id, version, categoryId, title, text: body, html, collaborators, remindAt, voices: [] }));
    } catch (error) {
      if (['changed', 'not_found'].includes(error?.data?.error?.code)) await reload(dispatch).catch(() => {}); // show what is there now
      throw error;
    }
  });
  ticking = save.catch(() => {});
  return trackSave(save);
};

/** Moves it to Trash. */
export const trashNote = id => async dispatch => {
  const { deletedAt } = await send(dispatch, 'trashNote', id);
  dispatch(patch(draft => {
    const i = draft.notes.findIndex(n => n.id === id);
    if (i >= 0) draft.trash.unshift({ ...draft.notes.splice(i, 1)[0], deletedAt });
  }));
};

/** `undo` is for straight after deleting. */
export const restoreNote = (id, undo = false) => async dispatch => {
  await send(dispatch, 'restoreNote', { id, undo });
  dispatch(patch(draft => {
    const i = draft.trash.findIndex(n => n.id === id);
    if (i < 0) return;
    draft.notes.push({ ...draft.trash.splice(i, 1)[0], deletedAt: null });
    draft.notes.sort((a, b) => b.updatedAt - a.updatedAt);
  }));
};

/** Deletes one note in Trash for good. */
export const destroyNote = id => async dispatch => {
  await send(dispatch, 'destroyNote', id);
  dispatch(patch(draft => { draft.trash = draft.trash.filter(n => n.id !== id); }));
};

export const emptyTrash = () => async dispatch => {
  await send(dispatch, 'emptyTrash');
  dispatch(patch(draft => { draft.trash = []; }));
};

export const readReminders = ids => async dispatch => {
  const { readAt } = await send(dispatch, 'readReminders', ids);
  dispatch(patch(draft => draft.notes.forEach(n => { if (ids.includes(n.id)) n.reminderReadAt = readAt; })));
};

const reload = dispatch => dispatch(infopadApi.endpoints.workspace.initiate(undefined, { subscribe: false, forceRefetch: true })).unwrap();
/** Gets everything from the server again. */
export const reloadWorkspace = () => reload;

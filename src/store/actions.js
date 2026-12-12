import { checkMove, getCategory, segments } from '../lib/categories.js';
import { infopadApi } from './api.js';
import { selectCats } from './selectors.js';
import { categoryMoved, expanded } from './uiSlice.js';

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

/** Saves the note, then its voice clips. Returns how many clips could not be saved. */
export const saveNote = ({ category, voices, ...content }) => async (dispatch, getState) => {
  const categoryId = getCategory(selectCats(getState()), category).id;
  const note = await send(dispatch, 'addNote', { ...content, categoryId });
  const results = [];
  for (const { blob, duration, peaks } of voices) {
    results.push(await send(dispatch, 'addVoice', { noteId: note.id, blob, duration, peaks }).catch(() => null));
  }
  const saved = results.filter(Boolean);
  dispatch(patch(draft => { draft.notes.unshift({ ...note, voices: saved }); }));
  return results.length - saved.length;
};

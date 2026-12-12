import { getCategory } from '../lib/categories.js';
import { ensureCategory, saveNote } from './actions.js';
import { selectCats } from './selectors.js';

/* Before InfoPad had a server, notes and plain-text passwords sat in the browser's local storage.
   Passwords are removed at once. Notes you wrote move to your account the first time you log in.
   Delete this file when nobody has old data left. */

const DATA_KEY = 'infopad-data';

export const removeOldPasswords = () => localStorage.removeItem('infopad-users');

function toBlob(dataUrl) {
  const [head, data] = dataUrl.split(',');
  return new Blob([Uint8Array.from(atob(data), c => c.charCodeAt(0))], { type: head.slice(5).split(';')[0] });
}

let running = false;

/** Returns how many notes were moved. Anything that fails stays in local storage for next time. */
export const importLegacy = user => async (dispatch, getState) => {
  if (running) return 0;
  running = true;
  try {
    const all = JSON.parse(localStorage.getItem(DATA_KEY) || '{}');
    const old = Object.hasOwn(all, user) ? all[user] : null;
    if (!old) return 0;
    const store = () => localStorage.setItem(DATA_KEY, JSON.stringify(all));

    const mine = old.notes.filter(n => n.mine);
    // The demo account already has its sample categories, so only those in use are copied.
    const paths = user === 'demo' ? mine.map(n => n.c) : old.cats.map(c => c[0]);
    for (const path of new Set(paths)) {
      if (!getCategory(selectCats(getState()), path)) await dispatch(ensureCategory(path));
    }
    let moved = 0;
    for (const n of [...mine].reverse()) {
      const { path } = await dispatch(ensureCategory(n.c));
      const { failed } = await dispatch(saveNote({
        category: path, title: n.t, text: n.b, html: n.html || '',
        remindAt: null,
        collaborators: (n.collab || []).map(c => ({ email: c.m, role: c.r })),
        voices: (n.voices || []).map(v => ({ blob: toBlob(v.src), duration: v.dur, peaks: v.peaks })),
      }));
      if (failed) throw new Error('A voice note could not be moved');
      old.notes.splice(old.notes.indexOf(n), 1);
      store();
      moved++;
    }
    delete all[user];
    if (Object.keys(all).length) store();
    else localStorage.removeItem(DATA_KEY);
    return moved;
  } finally {
    running = false;
  }
};

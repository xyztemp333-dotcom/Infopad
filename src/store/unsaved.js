/* Work that is not on the server yet. It is kept in memory only, never in the browser's storage, because notes are private. */

let editor = null; // the open editor: { isDirty(), flush() }
let draft = null; // a new note that was left before it had a category
const saves = new Set(); // saves still running after their editor closed

export const openEditor = e => {
  editor = e;
  return () => { if (editor === e) editor = null; };
};
export const keepDraft = d => { draft = d; };
export const takeDraft = () => {
  const d = draft;
  draft = null;
  return d;
};

export function trackSave(promise) {
  saves.add(promise);
  const done = () => saves.delete(promise);
  promise.then(done, done);
  return promise;
}
export const isSaving = () => saves.size > 0;
export const savesDone = () => Promise.allSettled([...saves]);

export const hasUnsaved = () => isSaving() || !!draft || !!editor?.isDirty();

/** Saves what is open. Resolves to true when nothing is left, or after `wait` milliseconds to whatever is true then. */
export async function saveEverything(wait = 8000) {
  const all = Promise.all([editor?.flush(), savesDone()]);
  await Promise.race([all, new Promise(resolve => setTimeout(resolve, wait))]);
  return !hasUnsaved();
}

import { createSelector } from '@reduxjs/toolkit';
import { SEP } from '../lib/text.js';
import { infopadApi } from './api.js';

const NOTHING = { categories: [], notes: [], trash: [] };
const selectWorkspaceResult = infopadApi.endpoints.workspace.select();
const selectMeResult = infopadApi.endpoints.me.select();

export const selectUser = state => selectMeResult(state).data ?? null;
const selectWorkspace = state => selectWorkspaceResult(state).data ?? NOTHING;

/** Categories as { id, path, color }. The server stores parents; screens think in paths like "Personal / Trip". */
export const selectCats = createSelector([state => selectWorkspace(state).categories], categories => {
  const byId = new Map(categories.map(c => [c.id, c]));
  const pathOf = c => (c.parentId ? pathOf(byId.get(c.parentId)) + SEP : '') + c.name;
  return categories.map(c => ({ id: c.id, path: pathOf(c), color: c.color }));
});

const withCategory = (cats, notes) => {
  const paths = new Map(cats.map(c => [c.id, c.path]));
  return notes.map(n => ({ ...n, category: paths.get(n.categoryId) }));
};
/** Notes with the path of their category added. Notes in Trash are never among them. */
export const selectNotes = createSelector([selectCats, state => selectWorkspace(state).notes], withCategory);
/** Last deleted first. */
export const selectTrash = createSelector([selectCats, state => selectWorkspace(state).trash ?? NOTHING.trash], (cats, trash) =>
  withCategory(cats, trash).sort((a, b) => b.deletedAt - a.deletedAt));

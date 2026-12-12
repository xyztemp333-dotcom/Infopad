import { useMemo } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useToast } from '../context/ToastContext.jsx';
import { nameOf } from '../lib/categories.js';
import * as actions from '../store/actions.js';
import { errorMessage } from '../store/api.js';
import { selectCats, selectNotes, selectUser } from '../store/selectors.js';
import { addingStarted, addingStopped, expanded, revealed, toggled } from '../store/uiSlice.js';

/** The logged-in user's categories and notes, and the ways to add to them. */
export function useWorkspace() {
  const dispatch = useDispatch();
  const user = useSelector(selectUser);
  const cats = useSelector(selectCats);
  const notes = useSelector(selectNotes);
  const changes = useMemo(() => ({
    ensureCategory: path => dispatch(actions.ensureCategory(path)),
    saveNote: note => dispatch(actions.saveNote(note)),
  }), [dispatch]);
  return { user, cats, notes, ...changes };
}

/** Sidebar controls that pages use too. */
export function useTree() {
  const dispatch = useDispatch();
  const toast = useToast();
  const open = useSelector(state => state.ui.open);
  const adding = useSelector(state => state.ui.adding);
  const controls = useMemo(() => ({
    expand: path => dispatch(expanded(path)),
    reveal: path => dispatch(revealed(path)),
    toggle: path => dispatch(toggled(path)),
    startAdding: parent => dispatch(addingStarted(parent)),
    stopAdding: () => dispatch(addingStopped()),
    async move(src, dst) {
      try {
        const moved = await dispatch(actions.moveCategory(src, dst));
        if (moved) toast(dst ? `Moved ${nameOf(src)} into ${nameOf(dst)}` : `${nameOf(src)} is now a main category`);
      } catch (error) {
        toast(error instanceof Error ? error.message : errorMessage(error));
      }
    },
  }), [dispatch, toast]);
  return { open, adding, ...controls };
}

import { useMemo } from 'react';
import { useDispatch } from 'react-redux';
import { useToast } from '../context/ToastContext.jsx';
import { display } from '../lib/categories.js';
import { destroyNote, emptyTrash, readReminders, restoreNote, trashNote } from '../store/actions.js';
import { errorMessage } from '../store/api.js';

/** Deleting, restoring and reading reminders, with their messages. Each returns true when it worked. */
export function useNoteActions() {
  const dispatch = useDispatch();
  const toast = useToast();
  return useMemo(() => {
    const attempt = async (action, done) => {
      try {
        await dispatch(action);
        done?.();
        return true;
      } catch (error) {
        toast(errorMessage(error));
        return false;
      }
    };
    return {
      trash: note => attempt(trashNote(note.id), () => toast(`Moved “${note.title || 'Untitled'}” to Trash`, {
        action: 'Undo', time: 5000, onAction: () => attempt(restoreNote(note.id, true), () => toast('Your note is back')),
      })),
      restore: note => attempt(restoreNote(note.id), () => toast(`Restored to ${display(note.category)}`)),
      destroy: note => attempt(destroyNote(note.id), () => toast('Deleted for good')),
      emptyTrash: () => attempt(emptyTrash(), () => toast('Trash emptied')),
      read: notes => (notes.length ? attempt(readReminders(notes.map(n => n.id))) : true),
    };
  }, [dispatch, toast]);
}

import { useEffect, useState } from 'react';
import { depth } from '../lib/categories.js';

export const OUTSIDE = ''; // dropping here makes a main category

/** Drag a category row onto another to nest it, or outside the tree to pull it out. */
export function useCategoryDrag(onMove) {
  const [dragging, setDragging] = useState(null);
  const [over, setOver] = useState(null);

  useEffect(() => {
    if (dragging === null) return;
    const nested = depth(dragging) > 1;
    document.body.classList.toggle('dnd', nested);
    const rowAt = e => e.target.closest?.('#side li[data-path]')?.dataset.path;

    const onOver = e => {
      const row = rowAt(e);
      const target = row && row !== dragging ? row : nested ? OUTSIDE : null;
      setOver(target);
      if (target === null) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
    };
    const onDrop = e => {
      e.preventDefault();
      const row = rowAt(e);
      if (row && row !== dragging) onMove(dragging, row);
      else if (!row && nested) onMove(dragging, OUTSIDE);
      end();
    };
    const end = () => {
      setDragging(null);
      setOver(null);
    };
    document.addEventListener('dragover', onOver);
    document.addEventListener('drop', onDrop);
    document.addEventListener('dragend', end);
    return () => {
      document.body.classList.remove('dnd');
      document.removeEventListener('dragover', onOver);
      document.removeEventListener('drop', onDrop);
      document.removeEventListener('dragend', end);
    };
  }, [dragging, onMove]);

  const onDragStart = e => {
    const path = e.target.closest?.('li[data-path]')?.dataset.path;
    if (!path) return;
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', path);
    setDragging(path);
  };
  return { dragging, over, onDragStart };
}

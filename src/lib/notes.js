/** [done, total] checklist points in one note */
export function checklistOf(note) {
  if (!note.html) return [0, 0];
  const doc = new DOMParser().parseFromString(note.html, 'text/html');
  return [doc.querySelectorAll('ul.todo>li.done').length, doc.querySelectorAll('ul.todo>li').length];
}

export const checklistTotal = notes =>
  notes.map(checklistOf).reduce((a, t) => [a[0] + t[0], a[1] + t[1]], [0, 0]);

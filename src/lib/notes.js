const parse = note => new DOMParser().parseFromString(note.html, 'text/html');
const itemsIn = doc => [...doc.querySelectorAll('ul.todo>li')].filter(li => li.textContent.trim());
const isDone = li => li.classList.contains('done');

/** The checklist points of one note, as { text, done }. */
export const pointsOf = note => (note.html?.includes('todo') ? itemsIn(parse(note)).map(li => ({ text: li.textContent.trim(), done: isDone(li) })) : []);

/** The note's html with one point ticked or unticked, or null when that point is not there any more. */
export function withPoint(note, index, text, done) {
  const doc = parse(note);
  const li = itemsIn(doc)[index];
  if (li?.textContent.trim() !== text) return null;
  li.classList.toggle('done', done);
  if (!li.classList.length) li.removeAttribute('class');
  return doc.body.innerHTML;
}

/** [done, total] checklist points in one note */
export function checklistOf(note) {
  const points = pointsOf(note);
  return [points.filter(p => p.done).length, points.length];
}

export const checklistTotal = notes =>
  notes.map(checklistOf).reduce((a, t) => [a[0] + t[0], a[1] + t[1]], [0, 0]);

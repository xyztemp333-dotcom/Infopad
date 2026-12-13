import { capSegment, norm } from '../../shared/rules.js';

export { capSegment, norm };
export const SEP = ' / ';

/** Tidies a path while it is being typed. */
export const capPath = v => v.replace(/^\s+/, '').split('/').map(capSegment).join('/');

/** Tidies a finished path: "personal/marriage/" -> "Personal / Marriage" */
export const cleanPath = v => capPath(v).split('/').map(s => s.trim()).filter(Boolean).join(SEP);

function editDistance(a, b) {
  const row = [...Array(b.length + 1).keys()];
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const t = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = t;
    }
  }
  return row[b.length];
}

/** True for near-duplicates such as "Shoping" and "Shopping", false for equal names. */
export function similar(x, y) {
  const a = norm(x), b = norm(y);
  if (!a || !b || a === b) return false;
  const short = Math.min(a.length, b.length);
  if (short >= 2 && (a.startsWith(b) || b.startsWith(a))) return true;
  if (short < 3) return false;
  return editDistance(a, b) <= (Math.max(a.length, b.length) <= 5 ? 1 : 2);
}

/** Rewrites an input's value while keeping the caret where the person is typing. */
export function rewriteInput(el, next) {
  if (el.value === next) return next;
  const caret = Math.max(0, el.selectionStart - (el.value.length - next.length));
  el.value = next;
  el.setSelectionRange(caret, caret);
  return next;
}

/** count(1, 'note') -> "1 note", count(2, 'sub-category', 'sub-categories') */
export const count = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export const formatTime = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

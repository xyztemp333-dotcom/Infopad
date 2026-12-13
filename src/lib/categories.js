import { MAX_DEPTH, nameKey } from '../../shared/rules.js';
import { SEP, norm, similar } from './text.js';

/* Categories are { id, path, color }, where path is up to three levels, like "Personal / Marriage / Haldi". */

export { MAX_DEPTH, SEP };
export const PALETTE = [
  ['#0a66e8', '#dbe7ff'], ['#f5a623', '#fff3b0'], ['#a259e6', '#ece3ff'], ['#34a853', '#d6f3e2'],
  ['#e8467c', '#ffe0ea'], ['#00a3a3', '#d4f4f4'], ['#ff7a1a', '#ffe4cc'],
];

export const segments = p => p.split(SEP);
export const depth = p => segments(p).length;
export const nameOf = p => segments(p).at(-1);
export const parentOf = p => segments(p).slice(0, -1).join(SEP);
export const ancestorAt = (p, i) => segments(p).slice(0, i + 1).join(SEP);
export const display = p => segments(p).join(' › ');
export const isUnder = (p, root) => p === root || p.startsWith(root + SEP);

export const boardUrl = p => '/board/' + segments(p).map(encodeURIComponent).join('/');
export const pathFromUrl = splat => splat.split('/').join(SEP);

export const getCategory = (cats, p) => cats.find(c => c.path === p);
export const topLevel = cats => cats.filter(c => depth(c.path) === 1);
export const childrenOf = (cats, p) => cats.filter(c => parentOf(c.path) === p).map(c => c.path);

export function colorsOf(cats, p) {
  const c = getCategory(cats, segments(p)[0]) || getCategory(cats, p);
  return PALETTE[(c ? c.color : 0) % PALETTE.length];
}
export const colorOf = (cats, p) => colorsOf(cats, p)[0];
export function tintOf(cats, p) {
  const strength = [62, 48, 36][Math.min(depth(p), 3) - 1];
  const [color, tint] = colorsOf(cats, p);
  return `light-dark(color-mix(in srgb, ${tint} ${strength}%, transparent), color-mix(in srgb, ${color} ${strength / 2}%, #14161f))`; // dark enough for white text
}

export const notesUnder = (notes, p) => notes.filter(n => isUnder(n.category, p));
export const countNotes = (notes, p) => notesUnder(notes, p).length;

/** Finds an existing category, ignoring case and punctuation. */
export const findCategory = (cats, p) =>
  cats.find(c => depth(c.path) === depth(p) && segments(c.path).every((s, i) => nameKey(s) === nameKey(segments(p)[i])));

/** Swaps each typed level for the matching existing one. */
export function resolvePath(cats, p) {
  const out = [];
  for (const s of segments(p)) {
    const found = findCategory(cats, [...out, s].join(SEP));
    out.push(found ? nameOf(found.path) : s);
  }
  return out.join(SEP);
}

export const similarSibling = (cats, p) =>
  cats.find(c => parentOf(c.path) === parentOf(p) && similar(nameOf(c.path), nameOf(p)))?.path;

/** The levels of p that do not exist yet. */
export const missingLevels = (cats, p) =>
  segments(p).map((s, i) => ancestorAt(p, i)).filter(q => !getCategory(cats, q));

export const remapPath = (p, { from, to }) => (p && isUnder(p, from) ? to + p.slice(from.length) : p);

/** Returns the move as { from, to }, or null when nothing changes. Throws when it is not allowed. */
export function checkMove(cats, src, dst) {
  const to = dst ? dst + SEP + nameOf(src) : nameOf(src);
  if (to === src) return null;
  if (dst && isUnder(dst, src)) throw new Error('A category cannot go inside itself');
  const below = Math.max(0, ...cats.filter(c => isUnder(c.path, src)).map(c => depth(c.path) - depth(src)));
  if (depth(to) + below > MAX_DEPTH) throw new Error('That would go deeper than 3 levels');
  if (findCategory(cats, to)) throw new Error(`${display(to)} already exists`);
  return { from: src, to };
}

const TEMPLATES = [
  [['marriage', 'wedding', 'shaadi', 'shadi', 'vivah'], ['Haldi', 'Mehendi', 'Sangeet', 'Engagement', 'Wedding day', 'Reception']],
  [['trip', 'travel', 'vacation', 'holiday', 'goa'], ['Tickets', 'Hotel', 'Packing', 'Itinerary', 'Budget']],
  [['college', 'school', 'university', 'studies'], ['Assignments', 'Exams', 'Projects', 'Timetable']],
  [['birthday', 'party'], ['Guest list', 'Cake', 'Decor', 'Gifts']],
  [['home', 'house'], ['Groceries', 'Bills', 'Repairs', 'Cleaning']],
  [['fitness', 'gym', 'health'], ['Workout plan', 'Diet', 'Progress']],
  [['job', 'jobhunt', 'career'], ['Applications', 'Interviews', 'Resume']],
  [['work', 'office'], ['Meetings', 'Projects', 'Ideas']],
];

/** Sub-category ideas for names like "Marriage" or "Trip" that are not there yet. */
export function suggestChildren(cats, p) {
  if (!p || depth(p) >= MAX_DEPTH) return [];
  const ideas = TEMPLATES.find(([keys]) => keys.includes(norm(nameOf(p))))?.[1] || [];
  const have = childrenOf(cats, p).map(k => norm(nameOf(k)));
  return ideas.filter(x => !have.includes(norm(x)));
}

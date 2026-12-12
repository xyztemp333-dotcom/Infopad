import { display } from './categories.js';

const MAX_NOTES = 20;
const MAX_CATEGORIES = 6;

const words = query => query.trim().split(/\s+/).filter(Boolean);
const escape = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const contains = (list, texts) => {
  const all = texts.join('\n').toLowerCase();
  return list.every(w => all.includes(w.toLowerCase()));
};

/** Finds notes by title, text (which includes checklist points), category and collaborators. Every word has to occur. */
export function search(query, notes, cats) {
  const list = words(query);
  if (!list.length) return null;
  const found = notes.filter(n => contains(list, [n.title, n.text, n.category, ...n.collaborators.map(c => c.email)]));
  const titleFirst = [...found.filter(n => contains(list, [n.title])), ...found.filter(n => !contains(list, [n.title]))];
  return {
    total: found.length,
    notes: titleFirst.slice(0, MAX_NOTES),
    categories: cats.filter(c => contains(list, [display(c.path)])).slice(0, MAX_CATEGORIES),
  };
}

/** Splits text into [part, matches] pairs, so the matches can be highlighted. */
export function highlight(text, query) {
  const list = words(query).sort((a, b) => b.length - a.length);
  if (!list.length) return [[text, false]];
  return text.split(new RegExp(`(${list.map(escape).join('|')})`, 'iu')).map((part, i) => [part, i % 2 === 1]).filter(([part]) => part);
}

/** The part of the note around the first match, or its beginning. */
export function excerpt(text, query) {
  const flat = text.replace(/\s+/g, ' ');
  const at = Math.min(...words(query).map(w => flat.toLowerCase().indexOf(w.toLowerCase())).map(i => (i < 0 ? Infinity : i)));
  const from = at === Infinity ? 0 : Math.max(0, at - 30);
  return (from ? '…' : '') + flat.slice(from, from + 100);
}

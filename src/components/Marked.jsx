import { highlight } from '../lib/search.js';

/** Text with the searched words highlighted. */
export default function Marked({ text, query }) {
  return highlight(text, query).map(([part, matches], i) => (matches ? <mark key={i}>{part}</mark> : part));
}

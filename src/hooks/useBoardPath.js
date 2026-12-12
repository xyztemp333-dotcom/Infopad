import { useMatch } from 'react-router';
import { pathFromUrl } from '../lib/categories.js';

/** The category path in a /board/... URL, or null on other pages. */
export function useBoardPath() {
  const match = useMatch('/board/*');
  return match ? pathFromUrl(match.params['*']) : null;
}

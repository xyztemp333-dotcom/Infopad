import { Fragment } from 'react';
import { Link } from 'react-router';
import { ancestorAt, boardUrl, segments } from '../lib/categories.js';

export const Separator = () => <span className="crs" aria-hidden="true">›</span>;

/** "Personal › Marriage", as links or plain text */
export default function Crumbs({ path, link = false }) {
  return segments(path).map((name, i) => (
    <Fragment key={i}>
      {i > 0 && <Separator />}
      {link ? <Link to={boardUrl(ancestorAt(path, i))}>{name}</Link> : name}
    </Fragment>
  ));
}

import { useEffect, useState } from 'react';
import { errorMessage } from '../../store/api.js';
import { useAdminUsersQuery } from '../../store/adminApi.js';
import Icon from '../Icon.jsx';

const joinedOn = at => new Date(at).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

/** Usernames and join dates, newest first, 50 at a time. */
export default function UsersPanel() {
  const [typed, setTyped] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const { data, error } = useAdminUsersQuery({ search, page });

  useEffect(() => {
    const id = setTimeout(() => { setSearch(typed.trim().toLowerCase()); setPage(1); }, 250);
    return () => clearTimeout(id);
  }, [typed]);

  return (
    <section className="panel">
      <div className="row userhead">
        <h3>Users</h3>
        <label className="search"><Icon name="search" /><input type="search" maxLength={20} placeholder="Search usernames" aria-label="Search usernames" value={typed} onChange={e => setTyped(e.target.value)} /></label>
      </div>
      {error && error.status !== 401 && <p className="ferr">{errorMessage(error)}</p>}
      {data && (
        <>
          <div className="tblwrap" tabIndex={0} role="region" aria-label="Users">
          <table className="satbl">
            <thead><tr><th scope="col">Username</th><th scope="col">Joined</th></tr></thead>
            <tbody>
              {data.users.map(u => <tr key={u.username}><td>{u.username}</td><td>{joinedOn(u.joined)}</td></tr>)}
              {!data.users.length && <tr><td colSpan={2} className="sample">{data.total ? 'No usernames match.' : 'No users yet.'}</td></tr>}
            </tbody>
          </table>
          </div>
          <div className="row userfoot">
            <span className="sample" role="status">{search ? `${data.found.toLocaleString()} of ${data.total.toLocaleString()} users match` : `${data.total.toLocaleString()} ${data.total === 1 ? 'user' : 'users'}`}</span>
            {data.pages > 1 && (
              <span className="pages">
                <button type="button" className="btn ghost sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
                <span className="sample">Page {page} of {data.pages}</span>
                <button type="button" className="btn ghost sm" disabled={page >= data.pages} onClick={() => setPage(page + 1)}>Next</button>
              </span>
            )}
          </div>
        </>
      )}
    </section>
  );
}

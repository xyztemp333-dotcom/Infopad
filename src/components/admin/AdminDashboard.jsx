import { useCallback, useEffect, useState } from 'react';
import { useAdminSession } from '../../hooks/useAdminSession.js';
import { errorMessage } from '../../store/api.js';
import { useAdminForgetMutation, useAdminLogoutMutation, useAdminOverviewQuery } from '../../store/adminApi.js';
import Logo from '../Logo.jsx';
import DayChart from './DayChart.jsx';
import UsersPanel from './UsersPanel.jsx';

const RANGES = [[7, '7 days'], [30, '30 days'], [84, '12 weeks']];
const FEATURES = [['notes', 'Notes', '#0a66e8'], ['categories', 'Categories', '#f5a623'], ['checklists', 'Checklists', '#34a853'], ['voice', 'Voice', '#a259e6'], ['sharing', 'Sharing', '#e8467c']];
const SHARING = [['notes', 'Notes with collaborators'], ['invites', 'Collaborator invites'], ['gmail', 'Gmail drafts opened'], ['copy', 'Note text copied']];
const RESULTS = { ok: 'Signed in', remembered: 'Signed in (remembered device)', failed: 'Wrong details', paused: 'Wrong details, sign-in paused' };

const number = n => n.toLocaleString();
const sum = days => days.reduce((total, d) => total + d.count, 0);
const when = at => new Date(at).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

const Stat = ({ label, value, note }) => <div className="stat"><div className="l">{label}</div><div className="v">{number(value)}</div><div className="s">{note}</div></div>;

const Facts = ({ title, kind, items }) => <><p className="covh">{title}</p><ul className={`cov ${kind}`}>{items.map(x => <li key={x}>{x}</li>)}</ul></>;

/** Read-only. The server only sends totals, usernames and join dates, so there is nothing else to show. */
export default function AdminDashboard({ remembered, onEnded }) {
  const [days, setDays] = useState(7);
  const { data, error, isFetching, refetch } = useAdminOverviewQuery(days);
  const [logout] = useAdminLogoutMutation();
  const [forget] = useAdminForgetMutation();
  const [problem, setProblem] = useState('');

  const expired = useCallback(() => onEnded('Your session has ended. Sign in again.'), [onEnded]);
  useAdminSession(expired);
  useEffect(() => { if (error?.status === 401) expired(); }, [error, expired]);

  const leave = action => async () => {
    try {
      await action().unwrap();
      onEnded();
    } catch (e) {
      setProblem(errorMessage(e)); // still signed in, so do not pretend otherwise
    }
  };

  return (
    <div id="app" className="admin">
      <div className="wrap">
        <div className="appbar">
          <Logo /><span className="sabadge">Super admin</span><span className="sp" />
          <div className="seg" role="group" aria-label="Date range">
            {RANGES.map(([d, label]) => <button key={d} type="button" className={d === days ? 'on' : undefined} aria-pressed={d === days} onClick={() => setDays(d)}>{label}</button>)}
          </div>
          {remembered && <button className="btn ghost" type="button" onClick={leave(forget)}>Forget this device</button>}
          <button className="btn ghost" type="button" onClick={leave(logout)}>Log out</button>
        </div>
        <main className="band">
          <h1 style={{ fontSize: 'clamp(28px,3.4vw,40px)' }}>Platform overview</h1>
          <p className="sample">Usernames and join dates are the only personal details. Everything else is anonymous totals. The demo account is left out.</p>
          {problem && <div className="msg err" role="alert">{problem}</div>}
          {error && error.status !== 401 && <div className="msg err" role="alert">{errorMessage(error)} <button type="button" className="btn sm" onClick={refetch}>Try again</button></div>}
          {data && <Numbers data={data} stale={isFetching} />}
        </main>
      </div>
    </div>
  );
}

function Numbers({ data, stale }) {
  const { totals, active, features, sharing, deleted, reminders, newUsers, newNotes, signIns } = data;
  const added = list => `+${number(sum(list))} in the period`;
  return (
    <div className={stale ? 'stale' : undefined} aria-busy={stale}>
      <div className="grid5">
        <Stat label="Total users" value={totals.users} note={added(newUsers)} />
        <Stat label="Active users" value={active} note="Logged in or saved something" />
        <Stat label="Notes" value={totals.notes} note={added(newNotes)} />
        <Stat label="Categories" value={totals.categories} note="Including sub-categories" />
        <Stat label="Voice clips" value={totals.voices} note="Across all notes" />
        <Stat label="Deleted notes" value={deleted.period} note={`${number(deleted.ever)} all time · ${number(deleted.inTrash)} in Trash now`} />
        <Stat label="Reminders set" value={reminders.set} note={`${number(reminders.upcoming)} still to come`} />
      </div>
      <div className="sagrid2">
        <DayChart title="New users per day" unit={['new user', 'new users']} days={newUsers} />
        <DayChart title="Notes saved per day" unit={['note', 'notes']} days={newNotes} />
      </div>
      <div className="sagrid2">
        <section className="panel">
          <h3>Most used features</h3>
          <p className="sample under-title">Share of active users who used each feature in the period</p>
          {FEATURES.map(([key, label, color]) => {
            const share = active ? Math.round((features[key] / active) * 100) : 0;
            return (
              <div key={key}>
                <div className="row"><span>{label}</span><span><b>{share}%</b> <span className="sample">{number(features[key])} of {number(active)}</span></span></div>
                <div className="bar"><i style={{ width: `${share}%`, background: color }} /></div>
              </div>
            );
          })}
        </section>
        <section className="panel">
          <h3>Sharing</h3>
          <div className="mini4">{SHARING.map(([key, label]) => <div key={key}><b>{number(sharing[key])}</b><span>{label}</span></div>)}</div>
        </section>
      </div>
      <div className="sagrid">
        <UsersPanel />
        <section className="panel">
          <h3>Data on this dashboard</h3>
          <Facts title="Available" kind="yes" items={['Usernames and join dates', 'Notes, categories and voice clip counts', 'Feature use and sharing totals', 'Deleted notes (count only) and reminders set']} />
          <Facts title="Not yet available" kind="wait" items={['Reminder alerts while InfoPad is closed']} />
          <Facts title="Never shown" kind="no" items={['Note titles or text', 'Passwords', 'Mobile numbers and emails', 'Voice recordings']} />
        </section>
      </div>
      <section className="panel" style={{ marginTop: 'var(--gap)' }}>
        <h3>Recent super admin sign-ins</h3>
        {signIns.map(({ at, result }, i) => (
          <div className="salog" key={`${at}-${i}`}><span>{when(at)}</span><span className={['failed', 'paused'].includes(result) ? 'bad' : undefined}>{RESULTS[result]}</span></div>
        ))}
      </section>
    </div>
  );
}

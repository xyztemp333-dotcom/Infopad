import { useState } from 'react';
import { useNow } from '../../hooks/useNow.js';
import { DAY, fromInput, reminderTime, toInput } from '../../lib/reminders.js';

const at = (days, hour) => new Date(Date.now() + days * DAY).setHours(hour, 0, 0, 0);

/** A calendar date and time. `value` is in milliseconds, or null. */
export default function ReminderField({ value, onChange }) {
  const now = useNow();
  const [typed, setTyped] = useState(() => toInput(value)); // can be half a date while typing
  function set(text) {
    setTyped(text);
    const next = fromInput(text);
    if (next !== value) onChange(next);
  }
  const quick = [['Later today', at(0, 18)], ['Tomorrow 9 AM', at(1, 9)], ['Next week', at(7, 9)]].filter(([, t]) => t > now);
  return (
    <div className="remrow">
      <label className="lab" htmlFor="nrem">Reminder</label>
      <input type="datetime-local" id="nrem" aria-describedby="nremh" value={typed} min="2000-01-01T00:00" max="2099-12-31T23:59" onChange={e => set(e.target.value)} />
      {typed
        ? <button type="button" className="btn ghost sm" onClick={() => set('')}>Clear</button>
        : quick.map(([label, t]) => <button key={label} type="button" className="chip2" onClick={() => set(toInput(t))}>{label}</button>)}
      <span className="sample" id="nremh">{value ? reminderTime(value, now) : 'It shows in your bell and on the overview. Keep InfoPad open to get the alert on time.'}</span>
    </div>
  );
}

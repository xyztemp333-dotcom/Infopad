import { useState } from 'react';

const label = day => new Date(`${day}T00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });

/** One bar per day. Point at a bar, or use the arrow keys, to read its number in the line below. */
export default function DayChart({ title, unit, days }) {
  const [picked, setPicked] = useState(null);
  const active = picked !== null && picked < days.length ? picked : null;
  const count = n => `${n.toLocaleString()} ${unit[n === 1 ? 0 : 1]}`;
  const biggest = Math.max(1, ...days.map(d => d.count));
  const total = days.reduce((sum, d) => sum + d.count, 0);

  function onKeyDown(e) {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!step) return;
    e.preventDefault();
    setPicked(Math.min(days.length - 1, Math.max(0, (active ?? days.length - (step > 0 ? 1 : 0)) + step)));
  }

  return (
    <section className="panel">
      <h3>{title}</h3>
      <div className="chart" tabIndex={0} role="group" aria-label={`${title}: ${count(total)} in ${days.length} days. Use the left and right arrow keys to read each day.`}
        onKeyDown={onKeyDown} onFocus={e => e.target.matches(':focus-visible') && setPicked(days.length - 1)} onBlur={() => setPicked(null)} onPointerLeave={() => setPicked(null)}>
        {days.map((d, i) => (
          <span key={d.day} className={i === active ? 'on' : undefined} onPointerEnter={() => setPicked(i)} onPointerDown={() => setPicked(i)}>
            <i className={d.count ? undefined : 'z'} style={{ height: `${(d.count / biggest) * 100}%` }} />
          </span>
        ))}
      </div>
      <div className="row sample axis">
        <span>{label(days[0].day)}</span>
        <span aria-live="polite">{active === null ? `${count(total)} in ${days.length} days` : <><b>{count(days[active].count)}</b> on {label(days[active].day)}</>}</span>
        <span>Today</span>
      </div>
    </section>
  );
}

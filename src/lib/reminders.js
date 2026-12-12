const MINUTE = 60_000;
export const DAY = 24 * 60 * MINUTE;

const midnight = t => new Date(t).setHours(0, 0, 0, 0);
const daysFrom = (now, t) => Math.round((midnight(t) - midnight(now)) / DAY);
export const clock = t => new Date(t).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
const shortDate = t => new Date(t).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', ...(new Date(t).getFullYear() !== new Date().getFullYear() && { year: 'numeric' }) });

const sentenceDay = (t, now) => ({ '-1': 'Yesterday', 0: 'Today', 1: 'Tomorrow' }[daysFrom(now, t)] ?? shortDate(t));
/** "Today, 6:00 PM" */
export const dateTime = (t, now = Date.now()) => `${sentenceDay(t, now)}, ${clock(t)}`;

/** "In 2 hours", "Tomorrow, 9:00 AM" or "Overdue · Yesterday, 6:00 PM" */
export function reminderTime(t, now) {
  if (t <= now) return `Overdue · ${dateTime(t, now)}`;
  const minutes = Math.ceil((t - now) / MINUTE);
  if (minutes < 60) return `In ${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours <= 12) return `In ${hours} ${hours === 1 ? 'hour' : 'hours'}, ${clock(t)}`;
  return dateTime(t, now);
}

const withReminder = notes => notes.filter(n => n.remindAt);
export const upcoming = (notes, now) => withReminder(notes).filter(n => n.remindAt > now).sort((a, b) => a.remindAt - b.remindAt);
/** Latest first. */
export const overdue = (notes, now) => withReminder(notes).filter(n => n.remindAt <= now).sort((a, b) => b.remindAt - a.remindAt);

/** What the bell lists: overdue ones, then those of the next 7 days. */
export const notifications = (notes, now) => [...overdue(notes, now), ...upcoming(notes, now).filter(n => n.remindAt <= now + 7 * DAY)];
/** Read ones count as new once more when their time comes. */
export const isUnread = (note, now) => !note.reminderReadAt || (note.remindAt <= now && note.reminderReadAt < note.remindAt);

const two = n => String(n).padStart(2, '0');
/** For <input type="datetime-local">, which works in the person's own time zone. */
export function toInput(t) {
  if (!t) return '';
  const d = new Date(t);
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}T${two(d.getHours())}:${two(d.getMinutes())}`;
}
export function fromInput(value) {
  const t = new Date(value).getTime();
  return t > 946_684_800_000 && t < 4_102_444_800_000 ? t : null; // the server accepts the years 2000 to 2099
}

const R = 13;
const LENGTH = 2 * Math.PI * R;

export default function ProgressRing({ done, total }) {
  const part = total ? done / total : 0;
  return (
    <span className="ring" title={`${done} of ${total} checklist points done`}>
      <svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true">
        <circle cx="17" cy="17" r={R} fill="none" stroke="var(--line)" strokeWidth="4" />
        <circle cx="17" cy="17" r={R} fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round"
          strokeDasharray={LENGTH} strokeDashoffset={LENGTH * (1 - part)} transform="rotate(-90 17 17)" />
      </svg>
      <b>{total ? `${Math.round(part * 100)}%` : '–'}</b>
    </span>
  );
}

const PATHS = {
  note: <><path d="M4 4h16v11l-5 5H4z" /><path d="M15 20v-5h5" /></>,
  arrowRight: <path d="M5 12h14M13 6l6 6-6 6" />,
  arrowUp: <path d="M12 19V5M5 12l7-7 7 7" />,
  back: <path d="M15 6l-6 6 6 6" />,
  caret: <path d="m9 6 6 6-6 6" />,
  shield: <><path d="M12 3 4 6v6c0 4.5 3.4 8.3 8 9 4.6-.7 8-4.5 8-9V6z" /><path d="m9 12 2 2 4-4" /></>,
  check: <path d="m5 12 5 5 9-10" />,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  trash: <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />,
  bell: <><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" /><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" /></>,
  alert: <path d="M12 6v8M12 18v.01" />,
  search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></>,
  grid: <><rect x="3" y="3" width="7" height="7" rx="2" /><rect x="14" y="3" width="7" height="7" rx="2" /><rect x="3" y="14" width="7" height="7" rx="2" /><rect x="14" y="14" width="7" height="7" rx="2" /></>,
  share: <><circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4" /></>,
  voice: <><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0" /></>,
  play: <path d="M7 5v14l12-7z" fill="currentColor" stroke="none" />,
  pause: <g fill="currentColor" stroke="none"><rect x="6" y="5" width="4" height="14" rx="1" /><rect x="14" y="5" width="4" height="14" rx="1" /></g>,
  /* editor tools */
  b: <path d="M7 5h6a3.5 3.5 0 0 1 0 7H7zM7 12h7a3.5 3.5 0 0 1 0 7H7z" />,
  i: <path d="M14 5h-4M14 19h-4M14 5l-4 14" />,
  u: <path d="M7 4v7a5 5 0 0 0 10 0V4M5 20h14" />,
  s: <path d="M5 12h14M16 6.5C15 5 13.6 4.5 12 4.5c-2.5 0-4 1.3-4 3 0 4 8 2.5 8 7 0 1.8-1.7 3-4 3-1.8 0-3.3-.6-4.3-2" />,
  hl: <path d="m9 15 6-6 3 3-6 6H9zM15 9l2-2 3 3-2 2M4 20h8" />,
  ul: <><circle cx="5" cy="7" r="1.3" /><circle cx="5" cy="12" r="1.3" /><circle cx="5" cy="17" r="1.3" /><path d="M10 7h10M10 12h10M10 17h10" /></>,
  ol: <path d="M4 5h2v4M4 9h3M4 14h3l-3 4h3M10 7h10M10 12h10M10 17h10" />,
  todo: <><rect x="3.5" y="4.5" width="6" height="6" rx="1.5" /><path d="m4.8 15.5 1.4 1.4 2.6-2.8M13 7.5h7M13 16h7" /></>,
  q: <path d="M5 6v12M9 9h10M9 14h7" />,
  hr: <><path d="M4 12h16" /><path d="M8 7h8M8 17h8" opacity=".4" /></>,
  h: <path d="M5 5v14M14 5v14M5 12h9M18 10l2-1v10" />,
  mic: <><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></>,
  undo: <><path d="M9 7 5 11l4 4" /><path d="M5 11h9a5 5 0 0 1 0 10h-2" /></>,
  redo: <><path d="m15 7 4 4-4 4" /><path d="M19 11h-9a5 5 0 0 0 0 10h2" /></>,
};

export default function Icon({ name, size = 16, stroke = 2, color = 'currentColor', round = false }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={stroke}
      {...(round && { strokeLinecap: 'round', strokeLinejoin: 'round' })} aria-hidden="true">
      {PATHS[name]}
    </svg>
  );
}

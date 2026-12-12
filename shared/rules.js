/* Rules used by both the browser and the server. The server always has the final say. */

export const MAX_DEPTH = 3;
export const PALETTE_SIZE = 7;
/** Notes stay in Trash this long, then they are deleted for good. */
export const TRASH_DAYS = 30;
export const LIMITS = {
  title: 200,
  text: 200_000,
  html: 500_000,
  categoryName: 60,
  collaborators: 50,
  voicesPerNote: 10,
  voiceBytes: 10 * 1024 * 1024,
  voiceSeconds: 5 * 60,
};

export const USERNAME_PATTERN = /^[a-z0-9_.]{3,20}$/;
export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;

export const passwordRules = p => ({ len: p.length >= 8, num: /\d/.test(p), let: /[a-z]/i.test(p) });
export const passwordOk = p => Object.values(passwordRules(p)).every(Boolean);

/** "hALDI" -> "Haldi" */
export const capSegment = s =>
  s.replace(/\s{2,}/g, ' ').replace(/^(\s*)(\S)(.*)$/s, (m, a, b, c) => a + b.toUpperCase() + c.toLowerCase());

export const norm = s => s.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, '');

/** Two sibling categories may not share this key, so "Haldi" and "haldi!" count as the same name. */
export const nameKey = s => norm(s) || s.trim().toLowerCase();

import sanitizeHtml from 'sanitize-html';
import { z } from 'zod';
import { EMAIL_PATTERN, LIMITS, MAX_DEPTH, USERNAME_PATTERN, capSegment, passwordOk } from '../shared/rules.js';
import { ApiError } from './lib/errors.js';

/** Returns clean data or throws a 400 that names the first bad field. Unknown fields are refused. */
export function parse(schema, input) {
  const result = schema.safeParse(input);
  if (result.success) return result.data;
  const { path, message } = result.error.issues[0];
  throw new ApiError(400, 'invalid', message, { field: path.join('.') });
}

const COMMON_PASSWORDS = new Set([
  'password1', 'password12', 'password123', 'passw0rd', 'p@ssw0rd', 'qwerty123', 'qwerty12', 'qwertyuiop1', '1q2w3e4r', '1q2w3e4r5t', 'q1w2e3r4',
  'abc12345', 'abcd1234', 'abc123456', 'a1234567', 'a12345678', 'a123456789', '12345678a', '123456789a', '1234qwer', 'iloveyou1', 'welcome1', 'welcome123',
  'admin123', 'letmein1', 'india123', 'sample123', 'test1234', 'demo1234', 'zxcvbnm1', 'asdfghjkl1', 'monkey123', 'dragon123', 'football1', 'cricket123',
]);

export const username = z.string().trim().toLowerCase().regex(USERNAME_PATTERN, 'Use 3 to 20 letters, numbers, dots or underscores.');

export const signupSchema = z.strictObject({
  username,
  mobile: z.string().regex(/^\d{10}$/, 'Enter your 10-digit mobile number.'),
  password: z.string().max(128, 'Use at most 128 characters.').refine(passwordOk, 'Use 8 or more characters with a letter and a number.'),
}).refine(v => !COMMON_PASSWORDS.has(v.password.toLowerCase()) && !v.password.toLowerCase().includes(v.username), {
  path: ['password'], message: 'That password is too easy to guess. Try something less common, without your username.',
});

export const loginSchema = z.strictObject({
  username: z.string().trim().toLowerCase().min(1).max(64).regex(/^\P{Cc}+$/u),
  password: z.string().min(1).max(128),
  remember: z.boolean().default(false),
});

export const overviewSchema = z.strictObject({ days: z.enum(['7', '30', '84']).default('7').transform(Number) });
export const adminUsersSchema = z.strictObject({
  search: z.string().trim().toLowerCase().max(20).regex(/^\P{Cc}*$/u).default(''),
  page: z.coerce.number().int().min(1).max(100_000).default(1),
});

/** Actions that only the browser knows about. */
export const usageSchema = z.strictObject({ feature: z.enum(['gmail', 'copy']) });

const categoryName = z.string().trim().min(1).max(LIMITS.categoryName, `Category names can have up to ${LIMITS.categoryName} characters.`)
  .regex(/^[^/\p{Cc}]+$/u, 'Category names cannot contain "/".').transform(capSegment);

export const pathSchema = z.strictObject({ names: z.array(categoryName).min(1).max(MAX_DEPTH, 'Up to 3 levels, like Personal / Marriage / Haldi.') });
export const moveSchema = z.strictObject({ parentId: z.uuid().nullable() });
export const idSchema = z.uuid('That link is not valid.');

const richText = html => sanitizeHtml(html, {
  allowedTags: ['p', 'div', 'h2', 'ul', 'ol', 'li', 'blockquote', 'hr', 'br', 'b', 'strong', 'i', 'em', 'u', 's', 'strike', 'span'],
  allowedAttributes: { span: ['style'] },
  allowedClasses: { ul: ['todo'], li: ['done'] },
  allowedStyles: { span: {
    'background-color': [/^#[0-9a-f]{3,8}$/i, /^rgba?\([\d\s.,%]+\)$/i, /^transparent$/],
    'font-weight': [/^(normal|bold|\d00)$/], 'font-style': [/^(normal|italic)$/], 'text-decoration': [/^(underline|line-through|none)$/],
  } },
});

export const noteSchema = z.strictObject({
  categoryId: z.uuid(),
  title: z.string().trim().max(LIMITS.title, `Titles can have up to ${LIMITS.title} characters.`),
  text: z.string().max(LIMITS.text, 'This note is too long.'),
  html: z.string().max(LIMITS.html, 'This note is too long.').transform(richText),
  collaborators: z.array(z.strictObject({
    email: z.string().trim().toLowerCase().max(254).regex(EMAIL_PATTERN, 'Enter a valid email to invite.'),
    role: z.enum(['edit', 'view']),
  })).max(LIMITS.collaborators),
  remindAt: z.number().int().min(Date.UTC(2000, 0)).max(Date.UTC(2100, 0)).nullable().default(null),
});
/** `version` is the one being changed. null means "keep mine", whatever has been saved since. */
export const noteUpdateSchema = noteSchema.extend({ version: z.number().int().min(1).nullable() });
export const restoreSchema = z.strictObject({ undo: z.boolean().default(false) });
export const readSchema = z.strictObject({ ids: z.array(z.uuid()).max(5000) });

export const voiceSchema = z.strictObject({
  duration: z.number().min(0).max(LIMITS.voiceSeconds + 1, 'A voice note can be up to 5 minutes.'),
  peaks: z.array(z.number().min(0).max(1)).length(40),
});

/** Works out the audio type from the file's first bytes. The type the browser claims is not trusted. */
export function audioType(bytes) {
  const ascii = (from, to) => bytes.subarray(from, to).toString('latin1');
  if (bytes.length < 12) return null;
  if (bytes.readUInt32BE(0) === 0x1a45dfa3) return 'audio/webm';
  if (ascii(0, 4) === 'OggS') return 'audio/ogg';
  if (ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WAVE') return 'audio/wav';
  if (ascii(0, 4) === 'fLaC') return 'audio/flac';
  if (ascii(4, 8) === 'ftyp') return 'audio/mp4';
  if (ascii(0, 3) === 'ID3') return 'audio/mpeg';
  if (bytes[0] === 0xff && (bytes[1] & 0xf6) === 0xf0) return 'audio/aac';
  if (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0) return 'audio/mpeg';
  return null;
}

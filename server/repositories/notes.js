import { randomUUID } from 'node:crypto';
import { LIMITS } from '../../shared/rules.js';
import { lockUser } from '../db.js';
import { ApiError, notFound } from '../lib/errors.js';

const MAX_NOTES = 5000;
const MAX_AUDIO_PER_USER = 500 * 1024 * 1024;

const contentContext = id => `note:${id}:content`;
const clipContext = id => `voice:${id}`;
/** The two facts the super admin's totals need: is there a checklist, and how many people were invited. */
const featuresOf = ({ html, collaborators }) => [/<ul class="todo">\s*<li/.test(html), collaborators.length];
const clipToClient = v => ({ id: v.id, duration: v.duration, peaks: v.peaks });

/** Notes and voice clips. Content is encrypted before it reaches the database. */
export function notesRepository(db, vault) {
  return {
    async list(userId) {
      const notes = await db.all('SELECT * FROM notes WHERE user_id = $1 ORDER BY created_at DESC, seq DESC', userId);
      // The audio itself is left out: it can be large, and the list does not need it.
      const clips = await db.all(`SELECT v.id, v.note_id, v.duration, v.peaks FROM voice_clips v
        JOIN notes n ON n.id = v.note_id WHERE n.user_id = $1 ORDER BY v.created_at, v.seq`, userId);
      const byNote = Map.groupBy(clips, v => v.note_id);
      return notes.map(n => ({
        id: n.id, categoryId: n.category_id, createdAt: n.created_at.getTime(),
        ...JSON.parse(vault.open(n.content, contentContext(n.id))),
        voices: (byNote.get(n.id) ?? []).map(clipToClient),
      }));
    },

    /** The caller has already checked that the category belongs to this user. */
    create: (userId, { categoryId, title, text, html, collaborators }) => db.transaction(async tx => {
      await lockUser(tx, userId);
      const { n } = await tx.get('SELECT COUNT(*)::int AS n FROM notes WHERE user_id = $1', userId);
      if (n >= MAX_NOTES) throw new ApiError(409, 'too_many', 'You have reached the limit of 5,000 notes.');
      const id = randomUUID();
      const createdAt = Date.now();
      const content = { title, text, html, collaborators };
      await tx.run('INSERT INTO notes (id, user_id, category_id, content, created_at, has_checklist, invites) VALUES ($1, $2, $3, $4, $5, $6, $7)',
        id, userId, categoryId, vault.seal(JSON.stringify(content), contentContext(id)), new Date(createdAt), ...featuresOf(content));
      return { id, categoryId, createdAt, ...content, voices: [] };
    }),

    /** Works out those facts for notes saved before they were tracked. */
    async fillFeatures() {
      for (;;) {
        const rows = await db.all('SELECT id, content FROM notes WHERE has_checklist IS NULL LIMIT 100');
        if (!rows.length) return;
        for (const { id, content } of rows) {
          await db.run('UPDATE notes SET has_checklist = $2, invites = $3 WHERE id = $1', id, ...featuresOf(JSON.parse(vault.open(content, contentContext(id)))));
        }
      }
    },

    async requireNote(userId, noteId) {
      if (!(await db.get('SELECT 1 FROM notes WHERE id = $1 AND user_id = $2', noteId, userId))) throw notFound('note');
    },

    addVoice: (userId, noteId, audio, { mime, duration, peaks }) => db.transaction(async tx => {
      await lockUser(tx, userId);
      const used = await tx.get(`SELECT COALESCE(SUM(v.size), 0)::float8 AS bytes, (COUNT(*) FILTER (WHERE v.note_id = $2))::int AS here
        FROM voice_clips v JOIN notes n ON n.id = v.note_id WHERE n.user_id = $1`, userId, noteId);
      if (used.here >= LIMITS.voicesPerNote) throw new ApiError(409, 'too_many', `A note can hold ${LIMITS.voicesPerNote} voice notes.`);
      if (used.bytes + audio.length > MAX_AUDIO_PER_USER) throw new ApiError(409, 'no_space', 'Your voice note storage is full.');
      const id = randomUUID();
      await tx.run('INSERT INTO voice_clips (id, note_id, mime, duration, peaks, size, audio, created_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)',
        id, noteId, mime, duration, JSON.stringify(peaks), audio.length, vault.seal(audio, clipContext(id)), new Date());
      return { id, duration, peaks };
    }),

    async readVoice(userId, id) {
      const clip = await db.get('SELECT v.mime, v.audio FROM voice_clips v JOIN notes n ON n.id = v.note_id WHERE v.id = $1 AND n.user_id = $2', id, userId);
      if (!clip) throw notFound('voice note');
      return { mime: clip.mime, audio: vault.open(clip.audio, clipContext(id)) };
    },
  };
}

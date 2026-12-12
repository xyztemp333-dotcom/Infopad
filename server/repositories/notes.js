import { randomUUID } from 'node:crypto';
import { LIMITS, TRASH_DAYS } from '../../shared/rules.js';
import { lockUser } from '../db.js';
import { ApiError, notFound } from '../lib/errors.js';

const MAX_NOTES = 5000;
const MAX_AUDIO_PER_USER = 500 * 1024 * 1024;

const contentContext = id => `note:${id}:content`;
const clipContext = id => `voice:${id}`;
/** The two facts the super admin's totals need: is there a checklist, and how many people were invited. */
const featuresOf = ({ html, collaborators }) => [/<ul class="todo">\s*<li/.test(html), collaborators.length];
const clipToClient = v => ({ id: v.id, duration: v.duration, peaks: v.peaks });
const ms = date => date?.getTime() ?? null;
const date = value => (value === null ? null : new Date(value));
/** Everything about a note except its content and voice clips. */
const noteToClient = n => ({
  id: n.id, categoryId: n.category_id, version: n.version, createdAt: ms(n.created_at), updatedAt: ms(n.updated_at ?? n.created_at),
  remindAt: ms(n.remind_at), reminderReadAt: ms(n.reminder_read_at), deletedAt: ms(n.deleted_at),
});
const KEPT = `(deleted_at IS NULL OR deleted_at > now() - interval '${TRASH_DAYS} days')`;

/** Daily totals for the super admin, without a name. They stay after the notes are gone. The demo account is left out. */
const countDeleted = (tx, user, day, change) => user.username !== 'demo' && tx.run(`INSERT INTO usage_daily (day, feature, uses) VALUES ($1::timestamptz::date, 'note_deleted', GREATEST($2, 0))
  ON CONFLICT (day, feature) DO UPDATE SET uses = GREATEST(usage_daily.uses + $2, 0)`, day, change);

/** Notes and voice clips. Content is encrypted before it reaches the database. */
export function notesRepository(db, vault) {
  return {
    /** Newest change first. Notes whose time in Trash is over are left out, even before the clean-up removes them. */
    async list(userId) {
      const notes = await db.all(`SELECT * FROM notes WHERE user_id = $1 AND ${KEPT}
        ORDER BY COALESCE(updated_at, created_at) DESC, created_at DESC, seq DESC`, userId);
      // The audio itself is left out: it can be large, and the list does not need it.
      const clips = await db.all(`SELECT v.id, v.note_id, v.duration, v.peaks FROM voice_clips v
        JOIN notes n ON n.id = v.note_id WHERE n.user_id = $1 ORDER BY v.created_at, v.seq`, userId);
      const byNote = Map.groupBy(clips, v => v.note_id);
      return notes.map(n => ({
        ...noteToClient(n),
        ...JSON.parse(vault.open(n.content, contentContext(n.id))),
        voices: (byNote.get(n.id) ?? []).map(clipToClient),
      }));
    },

    /** The caller has already checked that the category belongs to this user. */
    create: (userId, { categoryId, title, text, html, collaborators, remindAt = null }) => db.transaction(async tx => {
      await lockUser(tx, userId);
      const { n } = await tx.get('SELECT COUNT(*)::int AS n FROM notes WHERE user_id = $1', userId);
      if (n >= MAX_NOTES) throw new ApiError(409, 'too_many', 'You have reached the limit of 5,000 notes.');
      const id = randomUUID();
      const content = { title, text, html, collaborators };
      const row = await tx.get(`INSERT INTO notes (id, user_id, category_id, content, created_at, has_checklist, invites, remind_at)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *`,
      id, userId, categoryId, vault.seal(JSON.stringify(content), contentContext(id)), new Date(), ...featuresOf(content), date(remindAt));
      return { ...noteToClient(row), ...content, voices: [] };
    }),

    /** The caller has already checked the category. Returns the note without its voice clips. */
    async update(userId, id, { categoryId, title, text, html, collaborators, remindAt, version }) {
      const content = { title, text, html, collaborators };
      const row = await db.get(`UPDATE notes SET category_id = $3, content = $4, has_checklist = $5, invites = $6, remind_at = $7,
          reminder_read_at = CASE WHEN remind_at IS NOT DISTINCT FROM $7 THEN reminder_read_at END,
          updated_at = $8, version = version + 1
        WHERE id = $1 AND user_id = $2 AND deleted_at IS NULL AND ($9::int IS NULL OR version = $9) RETURNING *`,
      id, userId, categoryId, vault.seal(JSON.stringify(content), contentContext(id)), ...featuresOf(content), date(remindAt), new Date(), version);
      if (row) return { ...noteToClient(row), ...content };
      await this.requireNote(userId, id);
      throw new ApiError(409, 'changed', 'This note was changed somewhere else.');
    },

    /** Returns when it was deleted. Deleting twice counts once. */
    trash: (user, id) => db.transaction(async tx => {
      const row = await tx.get('UPDATE notes SET deleted_at = $3 WHERE id = $1 AND user_id = $2 AND deleted_at IS NULL RETURNING deleted_at', id, user.id, new Date());
      if (!row) throw notFound('note');
      await countDeleted(tx, user, row.deleted_at, 1);
      return ms(row.deleted_at);
    }),

    /** Undo straight after deleting also takes back the count. Restoring from Trash later does not. */
    restore: (user, id, { undo }) => db.transaction(async tx => {
      const row = await tx.get(`SELECT deleted_at, deleted_at > now() - interval '1 minute' AS recent FROM notes
        WHERE id = $1 AND user_id = $2 AND deleted_at IS NOT NULL AND ${KEPT} FOR UPDATE`, id, user.id);
      if (!row) throw notFound('note');
      await tx.run('UPDATE notes SET deleted_at = NULL WHERE id = $1', id);
      if (undo && row.recent) await countDeleted(tx, user, row.deleted_at, -1);
    }),

    /** For good, with its voice clips. Only works on notes that are in Trash. */
    async destroy(userId, id) {
      if (!(await db.run('DELETE FROM notes WHERE id = $1 AND user_id = $2 AND deleted_at IS NOT NULL', id, userId))) throw notFound('note');
    },
    emptyTrash: userId => db.run('DELETE FROM notes WHERE user_id = $1 AND deleted_at IS NOT NULL', userId),
    cleanUp: () => db.run(`DELETE FROM notes WHERE deleted_at IS NOT NULL AND NOT ${KEPT}`),

    async markRemindersRead(userId, ids) {
      const readAt = new Date();
      await db.run('UPDATE notes SET reminder_read_at = $3 WHERE user_id = $1 AND id = ANY($2::uuid[]) AND remind_at IS NOT NULL', userId, ids, readAt);
      return ms(readAt);
    },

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
      if (!(await db.get('SELECT 1 FROM notes WHERE id = $1 AND user_id = $2 AND deleted_at IS NULL', noteId, userId))) throw notFound('note');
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

    async removeVoice(userId, id) {
      if (!(await db.run('DELETE FROM voice_clips v USING notes n WHERE n.id = v.note_id AND v.id = $1 AND n.user_id = $2 AND n.deleted_at IS NULL', id, userId))) throw notFound('voice note');
    },

    async readVoice(userId, id) {
      const clip = await db.get('SELECT v.mime, v.audio FROM voice_clips v JOIN notes n ON n.id = v.note_id WHERE v.id = $1 AND n.user_id = $2', id, userId);
      if (!clip) throw notFound('voice note');
      return { mime: clip.mime, audio: vault.open(clip.audio, clipContext(id)) };
    },
  };
}

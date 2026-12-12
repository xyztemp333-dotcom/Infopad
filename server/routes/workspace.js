import express, { Router } from 'express';
import { LIMITS } from '../../shared/rules.js';
import { ApiError, notFound } from '../lib/errors.js';
import { audioType, idSchema, moveSchema, noteSchema, noteUpdateSchema, parse, pathSchema, readSchema, restoreSchema, usageSchema, voiceSchema } from '../validation.js';

/** Categories, notes and voice clips of the logged-in user. Mounted behind requireUser. */
export function workspaceRoutes({ categories, notes, usage }) {
  const router = Router();

  router.get('/workspace', async (req, res) => {
    const all = await notes.list(req.user.id);
    res.json({ categories: await categories.list(req.user.id), notes: all.filter(n => !n.deletedAt), trash: all.filter(n => n.deletedAt) });
  });

  router.post('/categories', async (req, res) => {
    const { names } = parse(pathSchema, req.body);
    res.status(201).json(await categories.ensurePath(req.user.id, names));
  });

  router.patch('/categories/:id', async (req, res) => {
    const { parentId } = parse(moveSchema, req.body);
    res.json({ categories: await categories.move(req.user.id, parse(idSchema, req.params.id), parentId) });
  });

  const readNote = async (schema, req) => {
    const note = parse(schema, req.body);
    if (!(await categories.owns(req.user.id, note.categoryId))) throw notFound('category');
    return note;
  };
  const noteId = req => parse(idSchema, req.params.id);

  router.post('/notes', async (req, res) => {
    res.status(201).json(await notes.create(req.user.id, await readNote(noteSchema, req)));
  });

  router.patch('/notes/:id', async (req, res) => {
    res.json(await notes.update(req.user.id, noteId(req), await readNote(noteUpdateSchema, req)));
  });

  router.post('/notes/:id/trash', async (req, res) => {
    res.json({ deletedAt: await notes.trash(req.user, noteId(req)) });
  });

  router.post('/notes/:id/restore', async (req, res) => {
    await notes.restore(req.user, noteId(req), parse(restoreSchema, req.body));
    res.status(204).end();
  });

  router.delete('/notes/:id', async (req, res) => {
    await notes.destroy(req.user.id, noteId(req));
    res.status(204).end();
  });

  router.delete('/trash', async (req, res) => {
    await notes.emptyTrash(req.user.id);
    res.status(204).end();
  });

  router.post('/reminders/read', async (req, res) => {
    res.json({ readAt: await notes.markRemindersRead(req.user.id, parse(readSchema, req.body).ids) });
  });

  router.post('/usage', async (req, res) => {
    const { feature } = parse(usageSchema, req.body);
    await usage.count(req.user, feature);
    res.status(204).end();
  });

  const checkNote = async (req, res, next) => {
    await notes.requireNote(req.user.id, noteId(req));
    next();
  };
  router.post('/notes/:id/voices', checkNote, express.raw({ type: () => true, limit: LIMITS.voiceBytes }), async (req, res) => {
    let meta;
    try {
      meta = JSON.parse(req.get('x-voice-meta'));
    } catch {
      throw new ApiError(400, 'invalid', 'That voice note is missing its details.');
    }
    const { duration, peaks } = parse(voiceSchema, meta);
    const mime = Buffer.isBuffer(req.body) && audioType(req.body);
    if (!mime) throw new ApiError(415, 'not_audio', 'That file is not a supported audio format.');
    res.status(201).json(await notes.addVoice(req.user.id, req.params.id, req.body, { mime, duration, peaks }));
  });

  router.get('/voices/:id', async (req, res) => {
    const { mime, audio } = await notes.readVoice(req.user.id, parse(idSchema, req.params.id));
    res.type(mime).set('Accept-Ranges', 'bytes');
    const range = req.range(audio.length); // Safari only plays audio it can ask for in parts
    if (range?.type !== 'bytes' || range.length !== 1) return res.send(audio);
    const [{ start, end }] = range;
    res.status(206).set('Content-Range', `bytes ${start}-${end}/${audio.length}`).send(audio.subarray(start, end + 1));
  });

  router.delete('/voices/:id', async (req, res) => {
    await notes.removeVoice(req.user.id, parse(idSchema, req.params.id));
    res.status(204).end();
  });

  return router;
}

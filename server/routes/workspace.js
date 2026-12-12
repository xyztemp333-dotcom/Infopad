import express, { Router } from 'express';
import { LIMITS } from '../../shared/rules.js';
import { ApiError, notFound } from '../lib/errors.js';
import { audioType, idSchema, moveSchema, noteSchema, parse, pathSchema, usageSchema, voiceSchema } from '../validation.js';

/** Categories, notes and voice clips of the logged-in user. Mounted behind requireUser. */
export function workspaceRoutes({ categories, notes, usage }) {
  const router = Router();

  router.get('/workspace', async (req, res) => {
    res.json({ categories: await categories.list(req.user.id), notes: await notes.list(req.user.id) });
  });

  router.post('/categories', async (req, res) => {
    const { names } = parse(pathSchema, req.body);
    res.status(201).json(await categories.ensurePath(req.user.id, names));
  });

  router.patch('/categories/:id', async (req, res) => {
    const { parentId } = parse(moveSchema, req.body);
    res.json({ categories: await categories.move(req.user.id, parse(idSchema, req.params.id), parentId) });
  });

  router.post('/notes', async (req, res) => {
    const note = parse(noteSchema, req.body);
    if (!(await categories.owns(req.user.id, note.categoryId))) throw notFound('category');
    res.status(201).json(await notes.create(req.user.id, note));
  });

  router.post('/usage', async (req, res) => {
    const { feature } = parse(usageSchema, req.body);
    await usage.count(req.user, feature);
    res.status(204).end();
  });

  const checkNote = async (req, res, next) => {
    await notes.requireNote(req.user.id, parse(idSchema, req.params.id));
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
    res.type(mime).send(audio);
  });

  return router;
}

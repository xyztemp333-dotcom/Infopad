import { Router } from 'express';
import { hashPassword, verifyPassword } from '../lib/crypto.js';
import { isDuplicate } from '../db.js';
import { ApiError } from '../lib/errors.js';
import { loginSchema, parse, signupSchema, username as usernameSchema } from '../validation.js';

const RESERVED = new Set(['admin', 'administrator', 'infopad', 'support', 'root', 'system', 'demo']);

export function authRoutes({ accounts, admin, cookies, limits, config }) {
  const router = Router();
  const decoyHash = hashPassword('no account has this password'); // makes unknown usernames take just as long
  const isReserved = name => RESERVED.has(name) || name.startsWith('super_'); // generated super admin names look like this
  const isTaken = async name => isReserved(name) || (await admin.find())?.username === name || !!(await accounts.findUser(name));
  const taken = () => new ApiError(409, 'taken', 'That username is taken. Try another.', { field: 'username' });

  router.get('/me', async (req, res) => {
    const token = cookies.read(req);
    const user = token && await accounts.findSession(token);
    res.json({ user: user ? { username: user.username } : null });
  });

  router.get('/usernames/:name', limits.usernameCheck, async (req, res) => {
    res.json({ available: !(await isTaken(parse(usernameSchema, req.params.name))) });
  });

  router.post('/signup', limits.signup, async (req, res) => {
    const { username, mobile, password } = parse(signupSchema, req.body);
    if (await isTaken(username)) throw taken();
    const passwordHash = await hashPassword(password);
    const user = await accounts.createUser({ username, mobile, passwordHash }).catch(error => {
      throw isDuplicate(error) ? taken() : error; // someone took it while we were hashing
    });
    await accounts.log('signup', { userId: user.id, ip: req.ip });
    res.status(201).json({ username });
  });

  router.post('/login', limits.loginByIp, limits.loginByUsername, async (req, res) => {
    const { username, password, remember } = parse(loginSchema, req.body);
    const locked = retryAfter => new ApiError(423, 'locked', 'Too many wrong passwords. For your safety, this account is paused for a few minutes.', { retryAfter });

    const attempt = await accounts.beginLogin(username);
    if (attempt.locked) throw locked(attempt.locked);

    // The demo password is public, so that account only works on a developer's machine.
    const user = config.production && username === 'demo' ? null : await accounts.findUser(username);
    const correct = await verifyPassword(password, user?.password_hash ?? await decoyHash);
    if (!user || !correct) {
      await accounts.log(attempt.triesLeft ? 'login_failed' : 'login_locked', { userId: user?.id, ip: req.ip });
      if (!attempt.triesLeft) throw locked(attempt.lockSeconds);
      throw new ApiError(401, 'bad_credentials',
        `That username or password is not right. ${attempt.triesLeft} ${attempt.triesLeft === 1 ? 'try' : 'tries'} left before a short pause.`);
    }

    await accounts.loginSucceeded(username);
    const previous = cookies.read(req);
    if (previous) await accounts.endSession(previous);
    const { token, maxAge } = await accounts.startSession(user.id, remember);
    await accounts.log('login', { userId: user.id, ip: req.ip });
    cookies.set(res, token, maxAge);
    res.json({ user: { username: user.username } });
  });

  router.post('/logout', async (req, res) => {
    const token = cookies.read(req);
    if (token) await accounts.endSession(token);
    cookies.clear(res);
    res.status(204).end();
  });

  return router;
}

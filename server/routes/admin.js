import { Router } from 'express';
import { hashPassword, verifyPassword } from '../lib/crypto.js';
import { ApiError } from '../lib/errors.js';
import { adminUsersSchema, loginSchema, overviewSchema, parse } from '../validation.js';

/** The super admin's sign-in and dashboard. Its sessions are separate, so no normal account can ever open this. */
export function adminRoutes({ admin, accounts, cookies, deviceCookies, limits }) {
  const router = Router();
  const decoyHash = hashPassword('no super admin has this password'); // a wrong username takes just as long
  const currentAdmin = async req => {
    const token = cookies.read(req);
    return token ? await admin.findSession(token) : undefined;
  };
  const isRemembered = async req => {
    const token = deviceCookies.read(req);
    return !!token && await admin.knowsDevice(token);
  };
  const endSession = async (req, res) => {
    const token = cookies.read(req);
    if (token) await admin.endSession(token);
    cookies.clear(res);
  };
  const forgetDevice = async (req, res) => {
    const token = deviceCookies.read(req);
    if (token) await admin.forgetDevice(token);
    deviceCookies.clear(res);
  };
  const signIn = async (req, res, event) => {
    await endSession(req, res);
    cookies.set(res, await admin.startSession());
    await accounts.log(event, { ip: req.ip });
  };

  router.get('/me', async (req, res) => {
    res.json({ signedIn: !!(await currentAdmin(req)), remembered: await isRemembered(req) });
  });

  router.post('/login', limits.adminLogin, async (req, res) => {
    const { username, password, remember } = parse(loginSchema, req.body);
    const paused = retryAfter => new ApiError(423, 'locked', `Too many wrong tries. Sign-in is paused. Try again in ${Math.ceil(retryAfter / 60)} min.`, { retryAfter });

    // Normal usernames are always lower case, so nobody can pause this sign-in from the normal login page.
    const attemptKey = `ADMIN:${username}`;
    const attempt = await accounts.beginLogin(attemptKey);
    if (attempt.locked) throw paused(attempt.locked);

    const row = await admin.find();
    const known = row?.username === username;
    const correct = await verifyPassword(password, known ? row.password_hash : await decoyHash);
    if (!known || !correct) {
      await accounts.log(attempt.triesLeft ? 'admin_login_failed' : 'admin_login_paused', { ip: req.ip });
      if (!attempt.triesLeft) throw paused(attempt.lockSeconds);
      throw new ApiError(401, 'bad_credentials', `Those details are not right. ${attempt.triesLeft} ${attempt.triesLeft === 1 ? 'try' : 'tries'} left.`);
    }

    await accounts.loginSucceeded(attemptKey);
    await forgetDevice(req, res);
    await signIn(req, res, 'admin_login');
    if (remember) {
      const { token, maxAge } = await admin.rememberDevice();
      deviceCookies.set(res, token, maxAge);
    }
    res.status(204).end();
  });

  /** Signs in again on a remembered device, without the password. */
  router.post('/resume', limits.adminLogin, async (req, res) => {
    if (!(await isRemembered(req))) throw new ApiError(401, 'not_remembered', 'This device is not remembered any more. Enter your username and password.');
    await signIn(req, res, 'admin_login_remembered');
    res.status(204).end();
  });

  /** The device stays remembered. */
  router.post('/logout', async (req, res) => {
    await endSession(req, res);
    res.status(204).end();
  });

  router.post('/forget', async (req, res) => {
    await forgetDevice(req, res);
    await endSession(req, res);
    res.status(204).end();
  });

  router.use(async (req, res, next) => {
    if (!(await currentAdmin(req))) throw new ApiError(401, 'logged_out', 'Your session has ended. Sign in again.');
    next();
  });

  router.get('/overview', async (req, res) => {
    const { days } = parse(overviewSchema, req.query);
    res.json(await admin.overview(days));
  });

  router.get('/users', async (req, res) => {
    const { search, page } = parse(adminUsersSchema, req.query);
    res.json(await admin.users(search, page));
  });

  return router;
}

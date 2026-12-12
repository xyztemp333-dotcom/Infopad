import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import { explainDatabaseError } from './db.js';
import { ApiError } from './lib/errors.js';

const MINUTE = 60_000;

export function securityHeaders({ secure }) {
  return [
    helmet({
      contentSecurityPolicy: { directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", 'https://fonts.googleapis.com'],
        styleSrcAttr: ["'unsafe-inline'"], // highlighter colours are style attributes
        fontSrc: ["'self'", 'https://fonts.gstatic.com'],
        imgSrc: ["'self'", 'data:'],
        mediaSrc: ["'self'", 'blob:'],
        connectSrc: ["'self'"],
        objectSrc: ["'none'"],
        baseUri: ["'none'"],
        formAction: ["'self'"],
        frameAncestors: ["'none'"],
        upgradeInsecureRequests: secure ? [] : null,
      } },
      strictTransportSecurity: secure ? { maxAge: 31536000, includeSubDomains: true } : false,
      referrerPolicy: { policy: 'no-referrer' },
    }),
    (req, res, next) => {
      res.set('Permissions-Policy', 'microphone=(self), camera=(), geolocation=(), payment=()');
      next();
    },
  ];
}

/**
 * Blocks cross-site requests. Other sites cannot send the custom header without permission
 * the server never gives, and the session cookie is SameSite=Strict as well.
 */
export function blockCrossSite({ origin, production }) {
  const isLocal = o => ['localhost', '127.0.0.1'].includes(URL.parse(o)?.hostname);
  return (req, res, next) => {
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
    const from = req.get('origin');
    const trusted = !from || from === origin || (!production && isLocal(from));
    if (!trusted || req.get('x-requested-with') !== 'infopad') throw new ApiError(403, 'cross_site', 'This request was blocked.');
    next();
  };
}

export function rateLimits(enabled) {
  const limiter = (windowMs, limit, options = {}) => rateLimit({
    windowMs, limit, standardHeaders: 'draft-8', legacyHeaders: false, skip: () => !enabled,
    handler: (req, res, next) => next(new ApiError(429, 'slow_down', 'Too many requests. Wait a little and try again.')),
    ...options,
  });
  return {
    everything: limiter(MINUTE, 300),
    loginByIp: limiter(15 * MINUTE, 50),
    loginByUsername: limiter(15 * MINUTE, 15, { keyGenerator: req => String(req.body?.username ?? '').trim().toLowerCase().slice(0, 64) }),
    signup: limiter(60 * MINUTE, 10, { skipFailedRequests: false }),
    usernameCheck: limiter(MINUTE, 40),
    adminLogin: limiter(15 * MINUTE, 20),
  };
}

/* ---- session cookie ---- */
export function sessionCookies({ secure }, id = 'infopad') {
  const name = secure ? `__Host-${id}` : id;
  const options = { httpOnly: true, secure, sameSite: 'strict', path: '/' };
  return {
    read: req => req.get('cookie')?.split(/;\s*/).find(c => c.startsWith(name + '='))?.slice(name.length + 1) || null,
    set: (res, token, maxAge) => res.cookie(name, token, { ...options, ...(maxAge && { maxAge }) }),
    clear: res => res.clearCookie(name, options),
  };
}

export function requireUser(accounts, cookies) {
  return async (req, res, next) => {
    const token = cookies.read(req);
    req.user = token && await accounts.findSession(token);
    if (!req.user) throw new ApiError(401, 'logged_out', 'Your session has ended. Log in again in another tab, then try once more.');
    next();
  };
}

/** Last stop for errors: people get a safe message, details stay in the server log. */
export function handleErrors(error, req, res, next) { // eslint-disable-line no-unused-vars
  if (res.headersSent) return res.destroy();
  if (error instanceof ApiError) {
    return res.status(error.status).json({ error: { code: error.code, message: error.message, ...error.extra } });
  }
  if (error.type === 'entity.too.large') return res.status(413).json({ error: { code: 'too_large', message: 'That is too large to save.' } });
  if (error.status === 404) return res.status(404).json({ error: { code: 'not_found', message: 'There is nothing here.' } });
  if (error.status >= 400 && error.status < 500) return res.status(400).json({ error: { code: 'invalid', message: 'That request could not be read.' } });
  const databaseProblem = explainDatabaseError(error);
  console.error(databaseProblem ?? error);
  if (databaseProblem) return res.status(503).json({ error: { code: 'database', message: 'InfoPad cannot reach its database right now. Try again in a moment.' } });
  res.status(500).json({ error: { code: 'server', message: 'Something went wrong on our side. Try again.' } });
}

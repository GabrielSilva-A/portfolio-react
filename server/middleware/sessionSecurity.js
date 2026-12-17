const COOKIE_NAME = 'portfolio_session';
function cookieOptions(env = process.env) {
  return { httpOnly: true, secure: env.NODE_ENV === 'production', sameSite: 'strict', path: '/api' };
}
function readSessionId(req) {
  const header = req.headers.cookie;
  if (typeof header !== 'string') return undefined;
  const matches = header.split(';').map(v => v.trim()).filter(v => v.startsWith(COOKIE_NAME + '='));
  if (matches.length !== 1) return undefined;
  return matches[0].slice(COOKIE_NAME.length + 1);
}
function setSessionCookie(res, session, env = process.env) {
  res.cookie(COOKIE_NAME, session.id, { ...cookieOptions(env), expires: new Date(session.expiresAt) });
}
function clearSessionCookie(res, env = process.env) {
  res.clearCookie(COOKIE_NAME, cookieOptions(env));
}
function noStore(req, res, next) {
  res.set('Cache-Control', 'no-store');
  next();
}
function createCsrfGuard(env = process.env) {
  const origin = env.AUTH_ALLOWED_ORIGIN;
  let valid = false;
  try {
    const url = new URL(origin);
    valid = url.origin === origin && (url.protocol === 'https:' ||
      (env.NODE_ENV !== 'production' && url.protocol === 'http:' && ['localhost','127.0.0.1'].includes(url.hostname)));
  } catch { /* Invalid configuration fails closed. */ }
  return (req, res, next) => {
    if (!valid) return next(Object.assign(new Error('AUTH_UNAVAILABLE'), { code: 'AUTH_UNAVAILABLE' }));
    if (req.get('Origin') !== origin || req.get('X-Portfolio-CSRF') !== '1') {
      return next(Object.assign(new Error('ACCESS_DENIED'), { code: 'ACCESS_DENIED' }));
    }
    if (!req.is('application/json')) {
      return next(Object.assign(new Error('AUTH_INVALID_INPUT'), { code: 'AUTH_INVALID_INPUT' }));
    }
    next();
  };
}
module.exports = { readSessionId, setSessionCookie, clearSessionCookie, noStore, createCsrfGuard };

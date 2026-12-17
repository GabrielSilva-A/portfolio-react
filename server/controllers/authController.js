const { createSessionService } = require('../services/sessionService');
const { readSessionId, setSessionCookie, clearSessionCookie } = require('../middleware/sessionSecurity');

function createAuthController({ env = process.env, service = createSessionService({ env }) } = {}) {
  async function login(req, res, next) {
    try {
      const body = req.body;
      if (!body || typeof body !== 'object' || Array.isArray(body) ||
          Object.keys(body).length !== 2 ||
          typeof body.email !== 'string' || !body.email.trim() || body.email.length > 254 ||
          typeof body.password !== 'string' || !body.password.length || body.password.length > 1024) {
        throw Object.assign(new Error('AUTH_INVALID_INPUT'), { code: 'AUTH_INVALID_INPUT' });
      }
      const session = await service.login(body.email, body.password);
      setSessionCookie(res, session, env);
      res.status(200).json({ userId: session.userId });
    } catch (error) { next(error); }
  }
  async function me(req, res, next) {
    try {
      const identity = await service.me(readSessionId(req));
      res.status(200).json({ userId: identity.userId });
    } catch (error) { next(error); }
  }
  async function logout(req, res, next) {
    try {
      await service.logout(readSessionId(req));
      clearSessionCookie(res, env);
      res.status(204).end();
    } catch (error) { next(error); }
  }
  return { login, me, logout };
}
module.exports = { createAuthController };

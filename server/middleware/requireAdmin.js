const { createSessionService } = require('../services/sessionService');
const { readSessionId } = require('./sessionSecurity');

function createRequireAdmin({ service = createSessionService() } = {}) {
  return async function requireAdmin(req, res, next) {
    res.set('Cache-Control', 'no-store');
    try {
      const identity = await service.me(readSessionId(req));
      req.admin = Object.freeze({ userId: identity.userId });
    } catch (error) {
      return next(error);
    }
    next();
  };
}
module.exports = { createRequireAdmin };

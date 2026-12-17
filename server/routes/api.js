const express = require('express');
const { getPortfolio } = require('../controllers/portfolioController');
const { submitContact } = require('../controllers/contactController');

const { validateContact } = require('../middlewares/validate');

const { createAuthController } = require('../controllers/authController');
const { createCsrfGuard } = require('../middleware/sessionSecurity');
const { createRequireAdmin } = require('../middleware/requireAdmin');
const { createAuthRateLimit } = require('../middleware/authRateLimit');
function createRouter({ env = process.env, service, rateLimitOptions } = {}) {
const router = express.Router();
const auth = createAuthController({ env, service });
const csrf = createCsrfGuard(env);
router.post('/auth/login', csrf, createAuthRateLimit(rateLimitOptions), auth.login);
router.get('/auth/me', auth.me);
router.post('/auth/logout', csrf, auth.logout);
router.get('/admin/session', createRequireAdmin({ service }), (req, res) => res.json(req.admin));

router.get('/portfolio', getPortfolio);
router.post('/contact', validateContact, submitContact);

return router;
}
module.exports = createRouter();
module.exports.createRouter = createRouter;

const express = require('express');
const { getPortfolio } = require('../controllers/portfolioController');
const { submitContact } = require('../controllers/contactController');

const { validateContact, validateBody } = require('../middlewares/validate');

const { createAdminProfileController } = require('../controllers/adminProfileController');
const { createAuthController } = require('../controllers/authController');
const { createCsrfGuard } = require('../middleware/sessionSecurity');
const { createRequireAdmin } = require('../middleware/requireAdmin');
const { createAuthRateLimit } = require('../middleware/authRateLimit');
function createRouter({ env = process.env, service, rateLimitOptions, profileService } = {}) {
const router = express.Router();
const auth = createAuthController({ env, service });
const csrf = createCsrfGuard(env);
const requireAdmin = createRequireAdmin({ service });
const profile = createAdminProfileController({ profileService });
router.post('/auth/login', csrf, createAuthRateLimit(rateLimitOptions), auth.login);
router.get('/auth/me', auth.me);
router.post('/auth/logout', csrf, auth.logout);
router.use('/admin', requireAdmin);
router.get('/admin/session', (req, res) => res.json(req.admin));
router.get('/admin/profile', profile.get);
router.post('/admin/profile', csrf, validateBody('profile'), profile.create);
router.patch('/admin/profile', csrf, validateBody('profile', { partial: true }), profile.update);

router.get('/portfolio', getPortfolio);
router.post('/contact', validateContact, submitContact);

return router;
}
module.exports = createRouter();
module.exports.createRouter = createRouter;

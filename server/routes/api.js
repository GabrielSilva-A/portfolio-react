const express = require('express');
const { getPortfolio } = require('../controllers/portfolioController');
const { submitContact } = require('../controllers/contactController');

const { validateContact } = require('../middlewares/validate');

const { createAuthController } = require('../controllers/authController');
const { createCsrfGuard } = require('../middleware/sessionSecurity');
const { createRequireAdmin } = require('../middleware/requireAdmin');
const { createAuthRateLimit } = require('../middleware/authRateLimit');
const router = express.Router();
const auth = createAuthController();
const csrf = createCsrfGuard();
router.post('/auth/login', csrf, createAuthRateLimit(), auth.login);
router.get('/auth/me', auth.me);
router.post('/auth/logout', csrf, auth.logout);
router.get('/admin/session', createRequireAdmin(), (req, res) => res.json(req.admin));

router.get('/portfolio', getPortfolio);
router.post('/contact', validateContact, submitContact);

module.exports = router;

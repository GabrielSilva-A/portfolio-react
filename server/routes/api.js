const express = require('express');
const { getPortfolio } = require('../controllers/portfolioController');
const { submitContact } = require('../controllers/contactController');

const { validateContact } = require('../middlewares/validate');

const router = express.Router();

router.get('/portfolio', getPortfolio);
router.post('/contact', validateContact, submitContact);

module.exports = router;

const express = require('express');
const { getPortfolio } = require('../controllers/portfolioController');
const { submitContact } = require('../controllers/contactController');

const router = express.Router();

router.get('/portfolio', getPortfolio);
router.post('/contact', submitContact);

module.exports = router;

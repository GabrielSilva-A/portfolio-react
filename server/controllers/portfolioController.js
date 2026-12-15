const portfolioRepository = require('../repositories/portfolioRepository');

async function getPortfolio(_req, res, next) {
  try {
    return res.json(await portfolioRepository.getPortfolio());
  } catch {
    return next({ code: 'PORTFOLIO_READ' });
  }
}

module.exports = { getPortfolio };

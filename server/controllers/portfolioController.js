const portfolioService = require('../services/portfolioService');

async function getPortfolio(_req, res, next) {
  try {
    const portfolio = await portfolioService.getPortfolio();
    if (portfolio === null) return next({ code: 'PORTFOLIO_NOT_FOUND' });
    return res.json(portfolio);
  } catch {
    return next({ code: 'PORTFOLIO_READ' });
  }
}

module.exports = { getPortfolio };

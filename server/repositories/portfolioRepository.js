const portfolioData = require('../data/portfolioData');

async function getPortfolio() {
  return portfolioData;
}

module.exports = { getPortfolio };

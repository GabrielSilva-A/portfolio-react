const staticRepository = require('../repositories/portfolioRepository');
const postgresRepository = require('../repositories/postgresPortfolioRepository');

function createService({ env = process.env, staticRepo = staticRepository,
  postgresRepo = postgresRepository.createRepository() } = {}) {
  async function getPortfolio() {
    const source = env.PORTFOLIO_SOURCE ?? (env.NODE_ENV === 'production' ? 'postgres' : 'static');
    if (source === 'static') return staticRepo.getPortfolio();
    if (source !== 'postgres') throw new Error('Invalid PORTFOLIO_SOURCE');
    const portfolio = await postgresRepo.getPortfolio(env.PORTFOLIO_PROFILE_ID);
    if (portfolio === null) return null;
    return portfolio;
  }
  return { getPortfolio };
}

module.exports = { createService, ...createService() };

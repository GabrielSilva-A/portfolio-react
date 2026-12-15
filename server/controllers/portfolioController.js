const portfolioRepository = require('../repositories/portfolioRepository');

async function getPortfolio(_req, res) {
  try {
    const portfolio = await portfolioRepository.getPortfolio();
    return res.json(portfolio);
  } catch {
    return res.status(500).json({
      success: false,
      message: 'No se pudo cargar el portfolio en este momento.'
    });
  }
}

module.exports = { getPortfolio };

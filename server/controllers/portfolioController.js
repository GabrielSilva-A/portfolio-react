const portfolioRepository = require('../repositories/portfolioRepository');
const { sendContactEmail } = require('../services/contactMailer');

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

async function submitContact(req, res) {
  const { name, email, subject, message } = req.body;

  if (!name || !email || !message) {
    return res.status(400).json({ success: false, message: 'Completa los campos obligatorios.' });
  }

  try {
    await sendContactEmail({ name, email, subject, message });
    return res.json({ success: true, message: 'Mensaje enviado correctamente.' });
  } catch (error) {
    console.error('Email delivery error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'No se pudo enviar el mensaje en este momento. Intenta nuevamente.'
    });
  }
}

module.exports = {
  getPortfolio,
  submitContact
};

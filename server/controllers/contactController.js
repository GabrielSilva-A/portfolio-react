const { sendContact } = require('../services/contactService');

async function submitContact(req, res) {
  try {
    if (!await sendContact(req.body)) {
      return res.status(400).json({ success: false, message: 'Completa los campos obligatorios.' });
    }
    return res.json({ success: true, message: 'Mensaje enviado correctamente.' });
  } catch {
    console.error('Email delivery error');
    return res.status(500).json({
      success: false,
      message: 'No se pudo enviar el mensaje en este momento. Intenta nuevamente.'
    });
  }
}

module.exports = { submitContact };

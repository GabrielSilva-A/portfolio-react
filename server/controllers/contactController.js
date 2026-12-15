const { sendContact } = require('../services/contactService');

async function submitContact(req, res, next) {
  try {
    if (!await sendContact(req.body)) {
      return next({ code: 'CONTACT_REQUIRED' });
    }
    return res.json({ success: true, message: 'Mensaje enviado correctamente.' });
  } catch {
    return next({ code: 'CONTACT_DELIVERY' });
  }
}

module.exports = { submitContact };

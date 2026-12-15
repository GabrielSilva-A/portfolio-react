const { sendContactEmail } = require('./contactMailer');

async function sendContact(form) {
  const { name, email, subject, message } = form || {};
  if (!name || !email || !message) {
    return false;
  }
  await sendContactEmail({ name, email, subject, message });
  return true;
}

module.exports = { sendContact };

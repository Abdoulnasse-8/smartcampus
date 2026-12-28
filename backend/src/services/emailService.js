const config = require('../config');

async function sendEmail({ to, subject, text }) {
  if (!config.RESEND_API_KEY || !config.MAIL_FROM) return false;
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    signal: AbortSignal.timeout(5000),
    headers: {
      Authorization: 'Bearer ' + config.RESEND_API_KEY,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ from: config.MAIL_FROM, to: [to], subject, text }),
  });
  if (!response.ok) throw new Error('Le fournisseur d’e-mail a refusé l’envoi');
  return true;
}

module.exports = { sendEmail };

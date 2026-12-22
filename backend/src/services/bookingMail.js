const config = require('../config');
const { get } = require('../db');

const labels = {
  confirmed: 'Réservation confirmée',
  pending: 'Demande enregistrée en attente de validation',
  approved: 'Réservation validée',
  rejected: 'Réservation refusée',
  cancelled: 'Réservation annulée',
};

async function notifyBooking(id, event) {
  if (!config.RESEND_API_KEY || !config.MAIL_FROM) return;
  try {
    const b = await get(
      `SELECT u.email, r.name, b.date, b.heure_debut, b.heure_fin
       FROM bookings b JOIN users u ON b.user_id = u.id JOIN rooms r ON b.room_id = r.id
       WHERE b.id = ?`, [id]
    );
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      signal: AbortSignal.timeout(4000),
      headers: {
        Authorization: 'Bearer ' + config.RESEND_API_KEY,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: config.MAIL_FROM, to: [b.email],
        subject: 'SmartCampus · ' + labels[event],
        text: `${labels[event]} (#${id})\nSalle ${b.name}\nLe ${b.date} de ${b.heure_debut} à ${b.heure_fin}.`,
      }),
    });
    if (!response.ok) throw new Error('Envoi refusé');
  } catch {
    // La réservation est déjà enregistrée. Ne pas encourager une seconde soumission.
    console.warn('Notification non envoyée', id, event);
  }
}

module.exports = { notifyBooking };

const config = require('../config');
const { get, run } = require('../db');
const { sendEmail } = require('./emailService');

const labels = {
  confirmed: 'Réservation confirmée',
  pending: 'Demande enregistrée en attente de validation',
  approved: 'Réservation validée',
  rejected: 'Réservation refusée',
  cancelled: 'Réservation annulée',
};

async function notifyBooking(id, event) {
  let notificationId;
  try {
    const booking = await get('SELECT user_id FROM bookings WHERE id = ?', [id]);
    if (!booking) return;
    const status = config.RESEND_API_KEY && config.MAIL_FROM ? 'pending' : 'disabled';
    const { lastInsertRowid } = await run(
      'INSERT INTO booking_notifications (booking_id, user_id, event, delivery_status) VALUES (?, ?, ?, ?) RETURNING id',
      [id, booking.user_id, event, status]
    );
    notificationId = lastInsertRowid;
    if (status === 'disabled') return;
    const detail = await get(
      'SELECT u.email, r.name, b.date, b.heure_debut, b.heure_fin ' +
        'FROM bookings b JOIN users u ON b.user_id = u.id ' +
        'JOIN rooms r ON b.room_id = r.id WHERE b.id = ?', [id]
    );
    await sendEmail({
      to: detail.email,
      subject: 'SmartCampus · ' + labels[event],
      text: labels[event] + ' (#' + id + ')\\nSalle ' + detail.name +
        '\\nLe ' + detail.date + ' de ' + detail.heure_debut + ' à ' + detail.heure_fin + '.',
    });
    await run("UPDATE booking_notifications SET delivery_status = 'sent' WHERE id = ?", [lastInsertRowid]);
  } catch (err) {
    if (notificationId) {
      try { await run("UPDATE booking_notifications SET delivery_status = 'failed' WHERE id = ?", [notificationId]); }
      catch { /* Une indisponibilité de la base ne doit pas annuler une réservation créée. */ }
    }
    console.warn('Notification non envoyée', id, event);
  }
}

module.exports = { notifyBooking };

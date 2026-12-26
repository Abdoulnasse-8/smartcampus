const config = require('../config');
const { all } = require('../db');
const { notifyBooking } = require('./bookingMail');

function partsAt(date) {
  const values = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
    timeZone: config.APP_TIME_ZONE,
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(date).filter(p => p.type !== 'literal').map(p => [p.type, p.value]));
  return {
    date: `${values.year}-${values.month}-${values.day}`,
    time: `${values.hour}:${values.minute}`,
  };
}

async function expireNoShows(now = new Date()) {
  const cutoff = partsAt(new Date(now.getTime() - 15 * 60 * 1000));
  const expired = await all(
    `UPDATE bookings SET status = 'cancelled', check_in_token_hash = NULL,
       check_in_token_expires_at = NULL
     WHERE status = 'approved' AND checked_in_at IS NULL
       AND (date < ? OR (date = ? AND heure_debut <= ?))
     RETURNING id`,
    [cutoff.date, cutoff.date, cutoff.time]
  );
  for (const row of expired) await notifyBooking(row.id, 'cancelled');
  return expired.length;
}

module.exports = { expireNoShows, partsAt };

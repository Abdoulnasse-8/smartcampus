require('dotenv').config();

// Driver : 'sqlite' (défaut — tests et docker run simple)
// ou 'postgres' (activé si DB_DRIVER=postgres ou si DATABASE_URL est fourni)
const DB_DRIVER =
  process.env.DB_DRIVER ||
  (process.env.DATABASE_URL ? 'postgres' : 'sqlite');

module.exports = {
  RESEND_API_KEY: process.env.NODE_ENV === 'test' ? '' : process.env.RESEND_API_KEY,
  MAIL_FROM: process.env.MAIL_FROM,
  FRONTEND_URL: process.env.FRONTEND_URL || 'http://localhost:3000',
  APP_TIME_ZONE: process.env.APP_TIME_ZONE || 'Africa/Casablanca',
  CORS_ORIGINS: (process.env.CORS_ORIGINS || 'http://localhost:3000,http://127.0.0.1:3000')
    .split(',').map((origin) => origin.trim()).filter(Boolean),
  LOGIN_RATE_LIMIT: Number(process.env.LOGIN_RATE_LIMIT || 30),
  LOGIN_RATE_WINDOW_MS: Number(process.env.LOGIN_RATE_WINDOW_MS || 15 * 60 * 1000),
  PORT: process.env.PORT || 8080,
  JWT_SECRET: process.env.JWT_SECRET || 'smartcampus-dev-secret-change-me',
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '24h',
  DB_DRIVER,
  DB_PATH: process.env.DB_PATH || 'smartcampus.db',
  DATABASE_URL: process.env.DATABASE_URL || '',
  // SC-27 : règles métier des réservations
  BOOKING_OPEN: process.env.BOOKING_OPEN || '08:00',
  BOOKING_CLOSE: process.env.BOOKING_CLOSE || '20:00',
  BOOKING_MAX_HOURS: Number(process.env.BOOKING_MAX_HOURS || 4),
  BOOKING_MAX_ACTIVE: Number(process.env.BOOKING_MAX_ACTIVE || 5),
};

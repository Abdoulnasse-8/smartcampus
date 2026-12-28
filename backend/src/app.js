const express = require('express');
const cors = require('cors');
const config = require('./config');
const { securityHeaders, apiRateLimit } = require('./middleware/security');
const authRoutes = require('./routes/auth');
const roomRoutes = require('./routes/rooms');
const bookingRoutes = require('./routes/bookings');
const userRoutes = require('./routes/users');
const equipmentRoutes = require('./routes/equipments');
const notificationRoutes = require('./routes/notifications');

const app = express();

app.disable('x-powered-by');
app.use(securityHeaders);
app.use(apiRateLimit);
app.use(cors({
  origin(origin, callback) {
    if (!origin || config.CORS_ORIGINS.includes(origin)) return callback(null, true);
    return callback(null, false);
  },
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Authorization', 'Content-Type'],
  maxAge: 600,
}));
app.use(express.json());

app.get('/api/health', (req, res) => {
  res.status(200).json({ status: 'ok' });
});

app.use('/api/auth', authRoutes);
app.use('/api/rooms', roomRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/stats', require('./routes/stats'));
app.use('/api/users', userRoutes);
app.use('/api/equipments', equipmentRoutes);
app.use('/api/notifications', notificationRoutes);

app.use((req, res) => {
  res.status(404).json({ error: 'Route inconnue' });
});

// Gestionnaire d'erreurs JSON (express 4 ne rejette pas les promesses seul)
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  console.error(`[ERROR] ${req.method} ${req.originalUrl} -> ${err.message}`);
  return res.status(err.statusCode || 500).json({ error: err.message || 'Erreur serveur' });
});

module.exports = app;

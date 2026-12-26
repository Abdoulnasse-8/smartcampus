const config = require('../config');

const buckets = new Map();

function securityHeaders(req, res, next) {
  res.set({
    'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'; base-uri 'none'",
    'Cross-Origin-Opener-Policy': 'same-origin',
    'Cross-Origin-Resource-Policy': 'same-site',
    'Origin-Agent-Cluster': '?1',
    'Referrer-Policy': 'no-referrer',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'X-Permitted-Cross-Domain-Policies': 'none',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  });
  if (process.env.NODE_ENV === 'production') {
    res.set('Strict-Transport-Security', 'max-age=15552000; includeSubDomains');
  }
  next();
}

function rateLimit({ limit, windowMs, message }) {
  return (req, res, next) => {
    const now = Date.now();
    const key = (req.ip || req.socket.remoteAddress) + ':' + (req.baseUrl || '') + req.path;
    let entry = buckets.get(key);
    if (!entry || now >= entry.resetAt) {
      entry = { count: 0, resetAt: now + windowMs };
      buckets.set(key, entry);
    }
    entry.count += 1;
    const remaining = Math.max(0, limit - entry.count);
    res.set('RateLimit-Policy', limit + ';w=' + Math.ceil(windowMs / 1000));
    res.set('RateLimit-Limit', String(limit));
    res.set('RateLimit-Remaining', String(remaining));
    res.set('RateLimit-Reset', String(Math.ceil((entry.resetAt - now) / 1000)));
    if (entry.count > limit) {
      res.set('Retry-After', String(Math.max(1, Math.ceil((entry.resetAt - now) / 1000))));
      return res.status(429).json({ error: message });
    }
    return next();
  };
}

const apiRateLimit = rateLimit({
  limit: 600,
  windowMs: 15 * 60 * 1000,
  message: 'Trop de requêtes. Réessayez plus tard.',
});

const authRateLimit = rateLimit({
  limit: config.LOGIN_RATE_LIMIT,
  windowMs: config.LOGIN_RATE_WINDOW_MS,
  message: 'Trop de tentatives. Réessayez plus tard.',
});

function clearRateLimits() {
  buckets.clear();
}

module.exports = { securityHeaders, apiRateLimit, authRateLimit, rateLimit, clearRateLimits };

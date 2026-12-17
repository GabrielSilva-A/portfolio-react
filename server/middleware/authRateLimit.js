function createAuthRateLimit({ limit = 5, windowMs = 15 * 60 * 1000, maxKeys = 10000, globalLimit = 100, now = Date.now } = {}) {
  const entries = new Map();
  let global = { count: 0, until: 0 };
  function reject(res, next, until, time) {
    res.set('Retry-After', String(Math.max(1, Math.ceil((until - time) / 1000))));
    return next(Object.assign(new Error('AUTH_RATE_LIMIT'), { code: 'AUTH_RATE_LIMIT' }));
  }
  return (req, res, next) => {
    const time = now();
    if (global.until <= time) global = { count: 0, until: time + windowMs };
    if (global.count >= globalLimit) return reject(res, next, global.until, time);
    const key = req.ip || req.socket?.remoteAddress || 'unknown';
    let entry = entries.get(key);
    if (!entry || entry.until <= time) {
      if (entries.size >= maxKeys) {
        for (const [ip, value] of entries) if (value.until <= time) entries.delete(ip);
      }
      if (!entries.has(key) && entries.size >= maxKeys) return reject(res, next, global.until, time);
      entry = { count: 0, until: time + windowMs };
      entries.set(key, entry);
    }
    if (entry.count >= limit) return reject(res, next, entry.until, time);
    entry.count++;
    global.count++;
    next();
  };
}
module.exports = { createAuthRateLimit };

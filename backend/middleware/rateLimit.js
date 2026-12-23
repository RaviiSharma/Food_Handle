// Small in-memory limiter (resets when the server restarts)
export function rateLimit({ windowMs, max, message, keyOf = (req) => req.ip, onlyFailures = false }) {
  const hits = new Map();

  setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of hits) if (entry.reset <= now) hits.delete(key);
  }, windowMs).unref();

  return (req, res, next) => {
    const key = keyOf(req);
    const now = Date.now();
    let entry = hits.get(key);

    if (!entry || entry.reset <= now) {
      entry = { count: 0, reset: now + windowMs };
      hits.set(key, entry);
    }

    if (entry.count >= max) {
      res.set("Retry-After", String(Math.ceil((entry.reset - now) / 1000)));
      return res.status(429).json({ success: false, message });
    }

    entry.count += 1;

    if (onlyFailures) {
      res.on("finish", () => {
        if (res.statusCode < 400) hits.delete(key);
      });
    }

    next();
  };
}

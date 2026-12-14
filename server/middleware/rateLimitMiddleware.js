import { AppError } from '../utils/appError.js';

export const createUserRateLimiter = ({
  windowMs = 60 * 1000,
  maxRequests = 20,
  keyGenerator = null,
  messagePrefix = 'Too many requests',
} = {}) => {
  const buckets = new Map();

  return (req, res, next) => {
    const resolvedMax = typeof maxRequests === 'function' ? maxRequests(req) : maxRequests;
    const key =
      typeof keyGenerator === 'function'
        ? keyGenerator(req)
        : req.userId
          ? `user:${req.userId}`
          : `ip:${req.ip || 'unknown'}`;

    const now = Date.now();
    const windowStart = now - windowMs;

    const existing = buckets.get(key) || [];
    const recent = existing.filter((ts) => ts > windowStart);

    if (recent.length >= resolvedMax) {
      const oldestInWindow = recent[0];
      const retryAfterSeconds = Math.max(1, Math.ceil((oldestInWindow + windowMs - now) / 1000));
      res.set('Retry-After', String(retryAfterSeconds));
      next(
        new AppError(
          `${messagePrefix}. Please wait ${retryAfterSeconds}s before trying again.`,
          429,
          'RATE_LIMITED'
        )
      );
      return;
    }

    recent.push(now);
    buckets.set(key, recent);

    if (buckets.size > 1000) {
      for (const [bucketKey, timestamps] of buckets.entries()) {
        if (!timestamps.some((ts) => ts > windowStart)) {
          buckets.delete(bucketKey);
        }
      }
    }

    next();
  };
};

export const createConcurrentRequestLimiter = ({
  maxConcurrent = 3,
  keyGenerator = null,
  message = 'Too many concurrent uploads are already in progress. Please wait for one to finish.',
} = {}) => {
  const activeCounts = new Map();

  return (req, res, next) => {
    const resolvedMax = typeof maxConcurrent === 'function' ? maxConcurrent(req) : maxConcurrent;
    const key =
      typeof keyGenerator === 'function'
        ? keyGenerator(req)
        : req.userId
          ? `user:${req.userId}`
          : `ip:${req.ip || 'unknown'}`;

    const current = activeCounts.get(key) || 0;
    if (current >= resolvedMax) {
      next(new AppError(message, 429, 'CONCURRENT_LIMIT_EXCEEDED'));
      return;
    }

    activeCounts.set(key, current + 1);
    let released = false;
    const release = () => {
      if (released) return;
      released = true;
      const updated = (activeCounts.get(key) || 1) - 1;
      if (updated <= 0) {
        activeCounts.delete(key);
      } else {
        activeCounts.set(key, updated);
      }
    };

    res.on('finish', release);
    res.on('close', release);
    next();
  };
};

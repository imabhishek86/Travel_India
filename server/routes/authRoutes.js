import { Router } from 'express';
import { register, login, getMe, logout } from '../controllers/authController.js';
import { requireAuth } from '../middleware/authMiddleware.js';
import { validateRegisterPayload, validateLoginPayload } from '../middleware/validateRequest.js';
import { createUserRateLimiter } from '../middleware/rateLimitMiddleware.js';

const router = Router();

const readPositiveLimit = (envKey, fallback) => {
  const parsed = Number(process.env[envKey]);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : fallback;
};

const loginAccountLimiter = createUserRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: () => readPositiveLimit('RATE_LIMIT_LOGIN_MAX', 10),
  keyGenerator: (req) => {
    const email =
      req.body && typeof req.body.email === 'string'
        ? req.body.email.trim().toLowerCase()
        : '';
    return `login:ip:${req.ip || 'unknown'}:email:${email}`;
  },
  messagePrefix: 'Too many login attempts',
});

const loginIpLimiter = createUserRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: () => readPositiveLimit('RATE_LIMIT_LOGIN_IP_MAX', 30),
  keyGenerator: (req) => `login:ip:${req.ip || 'unknown'}`,
  messagePrefix: 'Too many login attempts from this IP',
});

const registerLimiter = createUserRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: () => readPositiveLimit('RATE_LIMIT_REGISTER_MAX', 15),
  keyGenerator: (req) => `register:ip:${req.ip || 'unknown'}`,
  messagePrefix: 'Too many registration attempts',
});

router.post('/register', registerLimiter, validateRegisterPayload, register);
router.post('/login', loginIpLimiter, loginAccountLimiter, validateLoginPayload, login);
router.get('/me', requireAuth, getMe);
router.post('/logout', logout);

export default router;

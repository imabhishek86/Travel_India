import { Router } from 'express';
import {
  listMemories,
  getMemoryById,
  createMemoryRecord,
  updateMemoryRecord,
  deleteMemoryRecord,
} from '../controllers/memoryController.js';
import {
  validateObjectIdParam,
  validateMemoryPayload,
} from '../middleware/validateRequest.js';
import { requireAuth, verifyCsrfForCookieAuth } from '../middleware/authMiddleware.js';
import { createUserRateLimiter } from '../middleware/rateLimitMiddleware.js';

const router = Router();

const readPositiveLimit = (envKey, fallback) => {
  const parsed = Number(process.env[envKey]);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : fallback;
};

const memoryWriteLimiter = createUserRateLimiter({
  windowMs: 5 * 60 * 1000,
  maxRequests: () => readPositiveLimit('RATE_LIMIT_MEMORY_WRITE_MAX', 60),
  messagePrefix: 'Too many memory write requests',
});

router.use(requireAuth, verifyCsrfForCookieAuth);

router.get('/', listMemories);
router.get('/:id', validateObjectIdParam, getMemoryById);
router.post('/', memoryWriteLimiter, validateMemoryPayload(false), createMemoryRecord);
router.put('/:id', memoryWriteLimiter, validateObjectIdParam, validateMemoryPayload(true), updateMemoryRecord);
router.delete('/:id', memoryWriteLimiter, validateObjectIdParam, deleteMemoryRecord);

export default router;

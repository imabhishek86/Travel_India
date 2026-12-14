import { Router } from 'express';
import { uploadImages, deleteImageById } from '../controllers/uploadController.js';
import { requireAuth, verifyCsrfForCookieAuth } from '../middleware/authMiddleware.js';
import { handleImageMultipartUpload } from '../middleware/uploadMiddleware.js';
import { validateObjectIdParam } from '../middleware/validateRequest.js';
import {
  createUserRateLimiter,
  createConcurrentRequestLimiter,
} from '../middleware/rateLimitMiddleware.js';

const router = Router();

const readPositiveLimit = (envKey, fallback) => {
  const parsed = Number(process.env[envKey]);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : fallback;
};

const uploadRateLimiter = createUserRateLimiter({
  windowMs: 5 * 60 * 1000,
  maxRequests: () => readPositiveLimit('RATE_LIMIT_UPLOAD_MAX', 20),
  messagePrefix: 'Too many image upload requests',
});

const uploadConcurrencyLimiter = createConcurrentRequestLimiter({
  maxConcurrent: 3,
});

const deleteUploadRateLimiter = createUserRateLimiter({
  windowMs: 5 * 60 * 1000,
  maxRequests: () => readPositiveLimit('RATE_LIMIT_UPLOAD_DELETE_MAX', 40),
  messagePrefix: 'Too many image deletion requests',
});

router.use(requireAuth, verifyCsrfForCookieAuth);

router.post(
  '/images',
  uploadRateLimiter,
  uploadConcurrencyLimiter,
  handleImageMultipartUpload,
  uploadImages
);
router.delete('/images/:id', deleteUploadRateLimiter, validateObjectIdParam, deleteImageById);

export default router;

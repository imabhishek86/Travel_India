import { Router } from 'express';
import { getAssistantStatus, postAssistantChat } from '../controllers/assistantController.js';
import { validateAssistantChat } from '../middleware/validateRequest.js';
import { requireAuth, verifyCsrfForCookieAuth } from '../middleware/authMiddleware.js';
import { createUserRateLimiter } from '../middleware/rateLimitMiddleware.js';

const router = Router();
const assistantChatLimiter = createUserRateLimiter({
  windowMs: 60 * 1000,
  maxRequests: 25,
});

router.use(requireAuth, verifyCsrfForCookieAuth);

router.get('/status', getAssistantStatus);
router.post('/chat', assistantChatLimiter, validateAssistantChat, postAssistantChat);

export default router;

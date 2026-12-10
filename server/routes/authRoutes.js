import { Router } from 'express';
import { register, login, getMe, logout } from '../controllers/authController.js';
import { requireAuth } from '../middleware/authMiddleware.js';
import { validateRegisterPayload, validateLoginPayload } from '../middleware/validateRequest.js';

const router = Router();

router.post('/register', validateRegisterPayload, register);
router.post('/login', validateLoginPayload, login);
router.get('/me', requireAuth, getMe);
router.post('/logout', logout);

export default router;

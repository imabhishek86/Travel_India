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

const router = Router();

router.use(requireAuth, verifyCsrfForCookieAuth);

router.get('/', listMemories);
router.get('/:id', validateObjectIdParam, getMemoryById);
router.post('/', validateMemoryPayload(false), createMemoryRecord);
router.put('/:id', validateObjectIdParam, validateMemoryPayload(true), updateMemoryRecord);
router.delete('/:id', validateObjectIdParam, deleteMemoryRecord);

export default router;

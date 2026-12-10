import { Router } from 'express';
import { postAssistantChat } from '../controllers/assistantController.js';
import { validateAssistantChat } from '../middleware/validateRequest.js';

const router = Router();

router.post('/chat', validateAssistantChat, postAssistantChat);

export default router;

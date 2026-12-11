import { Router } from 'express';
import { uploadImages, deleteImageById } from '../controllers/uploadController.js';
import { requireAuth, verifyCsrfForCookieAuth } from '../middleware/authMiddleware.js';
import { handleImageMultipartUpload } from '../middleware/uploadMiddleware.js';
import { validateObjectIdParam } from '../middleware/validateRequest.js';

const router = Router();

router.use(requireAuth, verifyCsrfForCookieAuth);

router.post('/images', handleImageMultipartUpload, uploadImages);
router.delete('/images/:id', validateObjectIdParam, deleteImageById);

export default router;

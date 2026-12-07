import { Router } from 'express';
import multer from 'multer';
import * as storageController from '../controllers/storageController';

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

router.post('/upload', upload.single('file'), storageController.uploadFileHandler);
router.get('/public-url', storageController.getPublicUrl);
router.get('/signed-url', storageController.getSignedUrl);
router.delete('/file', storageController.removeFile);

export default router;
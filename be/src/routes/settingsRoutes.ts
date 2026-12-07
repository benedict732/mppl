import { Router } from 'express';
import * as settingsController from '../controllers/settingsController';

const router = Router();
router.get('/registration', settingsController.getRegistration);
router.put('/registration', settingsController.updateRegistration);

export default router;
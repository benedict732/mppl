import { Router } from 'express';
import * as periodController from '../controllers/periodController';

const router = Router();
router.get('/', periodController.getPeriods);
router.post('/', periodController.addPeriod);
router.patch('/:id/activate', periodController.activatePeriod);

export default router;
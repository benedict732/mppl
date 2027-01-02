import { Router } from 'express';
import * as periodController from '../controllers/periodController';

const router = Router();
router.get('/', periodController.getPeriods);
router.get('/with-usage', periodController.getPeriodsWithUsage);
router.post('/', periodController.addPeriod);
router.patch('/:id/activate', periodController.activatePeriod);
router.patch('/:id/activate-module', periodController.activatePeriodByModule);
router.patch('/:id/settings', periodController.updatePeriodSettings);
router.delete('/:id', periodController.deletePeriod);

export default router;
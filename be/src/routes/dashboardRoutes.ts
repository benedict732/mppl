import { Router } from 'express';
import * as dashboardController from '../controllers/dashboardController';

const router = Router();
router.get('/biro', dashboardController.getBiroSummary);
router.get('/ormawa/:role', dashboardController.getOrmawaSummary);

export default router;

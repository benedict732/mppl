import { Router } from 'express';
import * as structureController from '../controllers/structureController';

const router = Router();
router.get('/bureau', structureController.getBiroStructure);
router.put('/bureau', structureController.saveBiroStructure);
router.get('/:ormawa', structureController.getOrmawaStructure);
router.put('/:ormawa', structureController.saveOrmawaStructure);

export default router;
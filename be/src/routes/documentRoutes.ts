import { Router } from 'express';
import * as documentController from '../controllers/documentController';

const router = Router();
router.get('/', documentController.getDocuments);
router.get('/agendas', documentController.getAgendas);
router.post('/', documentController.createDocument);
router.post('/reports', documentController.submitReport);
router.post('/review-legacy', documentController.reviewDocumentByLegacy);
router.patch('/:id/resubmit', documentController.resubmitDocument);
router.post('/:id/review', documentController.reviewDocument);
router.patch('/agendas/:id/status', documentController.updateAgendaStatus);

export default router;
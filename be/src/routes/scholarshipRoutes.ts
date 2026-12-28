import { Router } from 'express';
import * as scholarshipController from '../controllers/scholarshipController';

const router = Router();
router.get('/lookup', scholarshipController.lookupStudent);
router.get('/applicants', scholarshipController.getApplicants);
router.post('/applicants', scholarshipController.upsertApplicant);
router.patch('/applicants/:id', scholarshipController.editApplicant);
router.delete('/applicants/:id', scholarshipController.removeApplicant);
router.post('/applicants/:id/reapply', scholarshipController.reapplyApplicant);

router.get('/recipients', scholarshipController.getRecipients);
router.post('/recipients', scholarshipController.upsertRecipient);
router.patch('/recipients/bulk-status', scholarshipController.bulkEditRecipientStatus);
router.post('/recipients/bulk-delete', scholarshipController.bulkRemoveRecipients);
router.patch('/recipients/:id', scholarshipController.editRecipient);
router.delete('/recipients/:id', scholarshipController.removeRecipient);
router.post('/recipients/:id/reapply', scholarshipController.reapplyRecipient);

router.get('/history', scholarshipController.getHistory);
router.post('/history', scholarshipController.archiveHistory);

export default router;
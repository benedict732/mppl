import { Router } from 'express';
import * as announcementController from '../controllers/announcementController';

const router = Router();
router.get('/public', announcementController.getPublicAnnouncements);
router.get('/public/:id', announcementController.getPublicAnnouncementById);
router.get('/', announcementController.getManagedAnnouncements);
router.post('/', announcementController.createAnnouncementHandler);
router.patch('/:id', announcementController.updateAnnouncementHandler);
router.delete('/:id', announcementController.deleteAnnouncementHandler);

export default router;
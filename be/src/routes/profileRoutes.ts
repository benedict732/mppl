import { Router } from 'express';
import * as profileController from '../controllers/profileController';

const router = Router();
router.get('/scholarships', profileController.getScholarships);
router.patch('/scholarships/:id', profileController.editScholarship);
router.get('/organizations', profileController.getOrganizations);
router.patch('/organizations/:role', profileController.editOrganization);

export default router;
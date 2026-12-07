import { Router } from 'express';
import * as memberController from '../controllers/memberController';

const router = Router();
router.get('/', memberController.getMembers);
router.post('/', memberController.addMember);
router.patch('/:id', memberController.editMember);
router.delete('/:id', memberController.removeMember);

export default router;
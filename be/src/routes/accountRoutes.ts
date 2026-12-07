import { Router } from 'express';
import * as accountController from '../controllers/accountController';

const router = Router();
router.get('/', accountController.getAccounts);
router.patch('/:id/status', accountController.updateStatus);
router.patch('/:id/role', accountController.updateRole);
router.delete('/:id', accountController.removeAccount);

export default router;
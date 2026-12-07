import { Router } from 'express';
import * as authController from '../controllers/authController';

const router = Router();
router.post('/login', authController.login);
router.post('/register', authController.register);
router.post('/logout', authController.logout);
router.post('/forgot-password', authController.forgotPassword);
router.get('/me', authController.getMe);
router.patch('/password', authController.updatePassword);

export default router;
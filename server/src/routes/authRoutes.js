import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { authControllers } from '../controllers/authController.js';
import { authenticate } from '../middleware/auth.js';
export function authRoutes(secret) {
  const router = Router();
  const controller = authControllers(secret);
  const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 30,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { message: 'Too many sign-in attempts. Try again later.' },
  });
  router.post('/register', limiter, controller.register);
  router.post('/login', limiter, controller.login);
  router.get('/me', authenticate(secret), controller.me);
  return router;
}

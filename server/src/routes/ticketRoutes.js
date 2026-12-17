import { Router } from 'express';
import * as controller from '../controllers/ticketController.js';
export const ticketRoutes = Router();
ticketRoutes.route('/').get(controller.list).post(controller.create);
ticketRoutes.get('/:id/activity', controller.history);
ticketRoutes.route('/:id/comments').get(controller.listComments).post(controller.addComment);
ticketRoutes.delete('/:id/comments/:commentId', controller.removeComment);
ticketRoutes
  .route('/:id')
  .get(controller.detail)
  .patch(controller.update)
  .delete(controller.remove);

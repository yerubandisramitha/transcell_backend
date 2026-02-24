import express from 'express';
import Handler from './handler';
import { authentication } from '@transcell-backend/shared-utils';

const handler = new Handler();
const router = express.Router();

// Payment type CRUD routes - All protected by authentication middleware
router.get('/', authentication, handler.list);
router.post('/create', authentication, handler.create);
router.post('/bulk_update', authentication, handler.bulkUpdate);
router.get('/:id', authentication, handler.get);
router.post('/:id/update', authentication, handler.update);
router.delete('/:id/delete', authentication, handler.delete);

export default router;

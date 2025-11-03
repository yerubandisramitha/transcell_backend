import express from 'express';
import Handler from './handler';
import { authentication } from '@transcell-backend/shared-utils';

const handler = new Handler();
const router = express.Router();

// Sales Executive CRUD routes - All protected by authentication middleware
router.post('/', authentication, handler.create);
router.get('/', authentication, handler.list);
router.get('/:id', authentication, handler.get);
router.put('/:id', authentication, handler.update);
router.delete('/:id', authentication, handler.delete);

export default router;

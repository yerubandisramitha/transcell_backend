import express from 'express';
import Handler from './handler';
import validatePregen from './validation';
const newHandler = new Handler();
const router = express.Router();

router.post('/create', validatePregen, newHandler.create)
router.post('/:id/update', validatePregen, newHandler.update)
router.post('/upsert', validatePregen, newHandler.upsert)
router.delete('/:id/delete', newHandler.delete)
router.get('/:id', newHandler.get)
router.get('', newHandler.list)

export default router

import express from 'express';
import Handler from './handler';
import validateTransvidan from './validation';
const newHandler = new Handler();
const router = express.Router();

router.post('/create', validateTransvidan, newHandler.create)
router.post('/:id/update', validateTransvidan, newHandler.update)
router.post('/upsert', validateTransvidan, newHandler.upsert)
router.delete('/:id/delete', newHandler.delete)
router.get('/:id', newHandler.get)
router.get('', newHandler.list)

export default router

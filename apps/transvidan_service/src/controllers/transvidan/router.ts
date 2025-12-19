import express from 'express';
import Handler from './handler';
import validateTransvidan from './validation';
const newHandler = new Handler();
const router = express.Router();

router.get('', newHandler.list)
router.post('/create', validateTransvidan, newHandler.create)
router.post('/upsert', validateTransvidan, newHandler.upsert)
router.get('/:id', newHandler.get)
router.post('/:id/update', validateTransvidan, newHandler.update)
router.delete('/:id/delete', newHandler.delete)

export default router

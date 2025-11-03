

import express from 'express';
import Handler from './handler';
import validateScellcareLead from './validation';
const newHandler = new Handler();
const router = express.Router();

router.post('/create', validateScellcareLead, newHandler.create)
router.post('/:id/update', validateScellcareLead, newHandler.update)
router.post('/upsert', validateScellcareLead, newHandler.upsert)
router.delete('/:id/delete', newHandler.delete)
router.get('/:id', newHandler.get)
router.get('', newHandler.list)

export default router



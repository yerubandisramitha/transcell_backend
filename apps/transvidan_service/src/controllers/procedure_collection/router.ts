import express from 'express';
import Handler from './handler';
import validateProcedureCollection from './validation';
const newHandler = new Handler();
const router = express.Router();

router.get('', newHandler.list)
router.post('/create', validateProcedureCollection, newHandler.create)
router.post('/upsert', validateProcedureCollection, newHandler.upsert)
router.get('/:id', newHandler.get)
router.post('/:id/update', validateProcedureCollection, newHandler.update)
router.delete('/:id/delete', newHandler.delete)

export default router

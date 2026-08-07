import express from 'express';
import Handler from './handler';
import validateEnrollment from './validation';
const newHandler = new Handler();
const router = express.Router();

router.get('', newHandler.list)
router.post('/create', validateEnrollment, newHandler.create)
router.post('/upsert', validateEnrollment, newHandler.upsert)
router.get('/:id', newHandler.get)
router.post('/:id/update', validateEnrollment, newHandler.update)
router.delete('/:id/delete', newHandler.delete)
router.post('/:id/assign-service', newHandler.assign_service)

export default router

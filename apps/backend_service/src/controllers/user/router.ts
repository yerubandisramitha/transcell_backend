

import express from 'express';
import Handler from './handler';
const newHandler = new Handler();
const router = express.Router();

router.post('/create', newHandler.create)
router.post('/:id/update', newHandler.update)
router.post('/upsert', newHandler.upsert)
router.delete('/:id/delete', newHandler.delete)
router.get('/:id', newHandler.get)
router.get('', newHandler.list)

router.post('/login', newHandler.login)
router.post('/send-otp', newHandler.sendOTP)
router.post('/verify-otp', newHandler.verifyOTP)



export default router



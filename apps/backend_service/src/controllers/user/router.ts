

import express from 'express';
import Handler from './handler';
const newHandler = new Handler();
const router = express.Router();
import { authentication } from "@transcell-backend/shared-utils";
router.post('/create', newHandler.create)
router.post('/upsert', newHandler.upsert)
router.post('/login', newHandler.login)
router.post('/send-otp', newHandler.sendOTP)
router.post('/verify-otp', newHandler.verifyOTP)

router.get('/profile', authentication, newHandler.getProfile)
router.put('/profile', authentication, newHandler.updateProfile)

// Specific routes must come before parameterized routes
router.get('/get_sales_executive', authentication, newHandler.getSalesExecutive)

router.post('/:id/update', newHandler.update)
router.delete('/:id/delete', newHandler.delete)
router.get('/:id', authentication, newHandler.get)
router.get('',authentication, newHandler.list)


export default router



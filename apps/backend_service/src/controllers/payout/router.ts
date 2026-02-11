

import express from 'express';
import Handler from './handler';

import { authentication } from "@transcell-backend/shared-utils";
const newHandler = new Handler();
const router = express.Router();

router.post('/create', authentication, newHandler.create)
router.post('/upsert', authentication, newHandler.upsert)

// List endpoints (must come before parameterized :id route)
router.get('', authentication, newHandler.list)
router.get('/payouts_list', authentication, newHandler.payoutsList)

// ID-based CRUD endpoints
router.post('/:id/update', authentication, newHandler.update)
router.delete('/:id/delete', authentication, newHandler.delete)
router.get('/:id', authentication, newHandler.get)

router.post('/razorpay/create',newHandler.CreateRazorPayOrder);
router.post('/razorpay/callback',newHandler.razorpayCallback);



export default router



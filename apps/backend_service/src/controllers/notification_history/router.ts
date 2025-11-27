

import express from 'express';
import Handler from './handler';
import validateLookupCode from './validation';
import { authentication } from "@transcell-backend/shared-utils";
const newHandler = new Handler();
const router = express.Router();

router.post('/create',authentication, validateLookupCode, newHandler.create)
router.post('/:id/update',authentication, validateLookupCode, newHandler.update)
router.post('/upsert',authentication, validateLookupCode, newHandler.upsert)
router.post('/mark-as-read',authentication, newHandler.markAsRead)
router.delete('/:id/delete',authentication, newHandler.delete)
router.get('/:id',authentication, newHandler.get)
router.get('', authentication, newHandler.list)

export default router



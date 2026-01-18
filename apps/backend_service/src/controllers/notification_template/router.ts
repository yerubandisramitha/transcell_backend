

import express from 'express';
import Handler from './handler';
import validateNotificationTemplate from './validation';
import { authentication } from "@transcell-backend/shared-utils";
const newHandler = new Handler();
const router = express.Router();

router.post('/create',authentication, validateNotificationTemplate, newHandler.create)
router.post('/:id/update',authentication, validateNotificationTemplate, newHandler.update)
router.delete('/:id/delete',authentication, newHandler.delete)
router.get('/:id',authentication, newHandler.get)
router.get('', authentication, newHandler.list)

export default router



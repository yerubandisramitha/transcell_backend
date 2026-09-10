

import express from 'express';
import Handler from './handler';
import validateScellcareLead from './validation';
import { authentication } from "@transcell-backend/shared-utils";
const newHandler = new Handler();
const router = express.Router();

router.post('/create',authentication, validateScellcareLead, newHandler.create)
router.post('/:id/update',authentication, validateScellcareLead, newHandler.update)
router.post('/:id/client_update',authentication, newHandler.clientUpdate)
router.post('/upsert',authentication, validateScellcareLead, newHandler.upsert)
router.delete('/:id/delete',authentication, newHandler.delete)
router.get('/:id',authentication, newHandler.get)
router.get('',authentication, newHandler.list)
export default router





import express from 'express';
import Handler from './handler';
import { authentication } from "@transcell-backend/shared-utils";
const newHandler = new Handler();
const router = express.Router();

router.get('/lead_data/:id',authentication, newHandler.leadData)

router.get('/admin_dashboard',authentication, newHandler.adminDashboard)

export default router



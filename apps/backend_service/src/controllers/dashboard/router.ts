

import express from 'express';
import Handler from './handler';
import { authentication } from "@transcell-backend/shared-utils";
const newHandler = new Handler();
const router = express.Router();

router.get('/lead_data/:id',authentication, newHandler.leadData)
router.get('/admin_dashboard',authentication, newHandler.adminDashboard)
router.get('/pregen_count_summary',authentication, newHandler.leadCountSummary)
router.get('/role_dashboard', authentication, newHandler.roleDashboard)
router.get('/tranvidan_count_summary', authentication, newHandler.tranvidanCountSummary)


export default router



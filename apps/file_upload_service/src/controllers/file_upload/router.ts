

import express from 'express';
import Handler from './handler';
import { authentication } from "@transcell-backend/shared-utils";
import validateFileUpload from './validation';
const newHandler = new Handler();
const router = express.Router();

router.post('/',authentication, validateFileUpload, newHandler.file_upload)
router.get('/sellcare_lead/:lead_id/generate_report', authentication, newHandler.generateReport)


export default router



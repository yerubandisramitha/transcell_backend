

import express from 'express';
import Handler from './handler';
import { authentication } from "@transcell-backend/shared-utils";
import validateFileUpload from './validation';
const newHandler = new Handler();
const router = express.Router();

router.post('/',authentication, validateFileUpload, newHandler.file_upload)
router.get('/sellcare_lead/:lead_id/generate_report', authentication, newHandler.generateReport)


router.post('/scellcare_lead_create/download_excel',authentication,newHandler.downloadScellcareLeadExcel);
router.post('/scellcare_lead_create/upload_excel',authentication,newHandler.UploadScellcareLeadExcel);

router.post('/sales_executive_create/download_excel',authentication,newHandler.downloadSalesExecutiveExcel);
router.post('/sales_executive_create/upload_excel',authentication,newHandler.UploadSalesExecutiveExcel);

router.post('/hospital_create/download_excel',authentication,newHandler.downloadHospitalExcel);
router.post('/hospital_create/upload_excel',authentication,newHandler.UploadHospitalExcel);

// Batch Testing endpoints (no authentication required for now)
router.post('/batch_testing/elisa_data', validateFileUpload, newHandler.uploadElisaData);
router.post('/batch_testing/flow_data', validateFileUpload, newHandler.uploadFlowData);

export default router



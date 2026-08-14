

import express from 'express';
import Handler from './handler';
import { authentication } from "@transcell-backend/shared-utils";
import validateFileUpload from './validation';
const newHandler = new Handler();
const router = express.Router();

router.post('/',authentication, validateFileUpload, newHandler.file_upload)
router.get('/sellcare_lead/:lead_id/generate_report', authentication, newHandler.generateReport)
router.get('/scellcare_lead/:lead_id/generate_agreement', authentication, newHandler.generateClientAgreement)
router.get('/transvidan/:case_id/product_accountability_report', authentication, newHandler.generateProductAccountabilityRecordPDF)

router.get('/procedure-collection/:case_id/product_accountability_report/cd34', authentication, newHandler.generateCD34AccountabilityRecordPDF)
router.get('/procedure-collection/:case_id/product_accountability_report/tcr', authentication, newHandler.generateTCRAccountabilityRecordPDF)

router.post('/scellcare_lead_create/download_excel',authentication,newHandler.downloadScellcareLeadExcel);
router.post('/scellcare_lead_create/upload_excel',authentication,newHandler.UploadScellcareLeadExcel);

router.post('/pregen_create/download_excel', authentication, newHandler.downloadPregenCreateExcel);
router.post('/pregen_create/upload_excel', authentication, newHandler.UploadPregenCreateExcel);

router.post('/transvidan_create/download_excel', authentication, newHandler.downloadTransvidanCreateExcel);
router.post('/transvidan_create/upload_excel', authentication, newHandler.UploadTransvidanCreateExcel);

router.post('/mesen_collection_create/download_excel', authentication, newHandler.downloadMesenCollectionCreateExcel);
router.post('/mesen_collection_create/upload_excel', authentication, newHandler.UploadMesenCollectionCreateExcel);

router.post('/sales_executive_create/download_excel',authentication,newHandler.downloadSalesExecutiveExcel);
router.post('/sales_executive_create/upload_excel',authentication,newHandler.UploadSalesExecutiveExcel);

router.post('/hospital_create/download_excel',authentication,newHandler.downloadHospitalExcel);
router.post('/hospital_create/upload_excel',authentication,newHandler.UploadHospitalExcel);

router.get('/pregen/download_csv', authentication, newHandler.downloadPregenExcel);
router.get('/payout/download_csv', authentication, newHandler.downloadPayoutCsv);
router.get('/scellcare/download_csv', authentication, newHandler.downloadScellcareCsv);
router.get('/transvidan/download_csv', authentication, newHandler.downloadTransvidanCsv);


export default router



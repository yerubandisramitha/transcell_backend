import express from 'express';
import Handler from './handler';
const newHandler = new Handler();
const router = express.Router();

router.get('/sample/status', newHandler.getSingleSampleStatus);
router.get('/samples/status', newHandler.getAllSampleStatus);
router.get('/sample/report', newHandler.getPdfReport);
router.post('/patient_info', newHandler.postPatientInfo);
router.get('/sample/counselling/status', newHandler.getCounsellingStatusSingle);
router.get('/samples/counselling/status', newHandler.getAllCounsellingStatus);

export default router;

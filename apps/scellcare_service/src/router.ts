import express from 'express';

import scellcareLeadRouter from './controllers/scellcare_lead/router';
const router = express.Router();

router.use('/scellcare_lead', scellcareLeadRouter);

export default router;
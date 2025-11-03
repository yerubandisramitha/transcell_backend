import express from 'express';

import fileUploadRouter from './controllers/file_upload/router';

const router = express.Router();

router.use('/', fileUploadRouter);

export default router;
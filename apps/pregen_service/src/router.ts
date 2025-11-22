import express from 'express';

import pregenRouter from './controllers/pregen/router';
const router = express.Router();

router.use('/client', pregenRouter);

export default router;

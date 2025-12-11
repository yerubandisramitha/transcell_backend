import express from 'express';
import transvidanRouter from './controllers/transvidan/router';

const router = express.Router();

router.use('', transvidanRouter);

export default router;

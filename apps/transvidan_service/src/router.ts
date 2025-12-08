import express from 'express';
import transvidanRouter from './controllers/transvidan/router';

const router = express.Router();

router.use('/transvidan', transvidanRouter);

export default router;

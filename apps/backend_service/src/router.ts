import express from 'express';

import lookupCodeRouter from './controllers/lookup_code/router';
import userRouter from './controllers/user/router';
const router = express.Router();

router.use('/lookup_code', lookupCodeRouter);
router.use('/user', userRouter);

export default router;
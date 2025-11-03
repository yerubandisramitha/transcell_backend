import express from 'express';

import lookupCodeRouter from './controllers/lookup_code/router';
import userRouter from './controllers/user/router';
import hospitalRouter from './controllers/hospital/router';
import salesExecutiveRouter from './controllers/sales_executive/router';

const router = express.Router();

router.use('/lookup_code', lookupCodeRouter);
router.use('/user', userRouter);
router.use('/hospital', hospitalRouter);
router.use('/sales_executive', salesExecutiveRouter);

export default router;
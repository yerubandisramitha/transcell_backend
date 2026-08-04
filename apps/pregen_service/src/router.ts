import express from 'express';

import pregenRouter from './controllers/pregen/router';
import thirdPartyRouter from './controllers/third_party/router';
const router = express.Router();

router.use('/client', pregenRouter);
router.use('/third-party', thirdPartyRouter);

export default router;

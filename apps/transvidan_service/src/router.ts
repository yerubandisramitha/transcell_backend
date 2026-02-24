import express from 'express';
import transvidanRouter from './controllers/transvidan/router';
import mesenCollectionRouter from './controllers/mesen_collection/router';

const router = express.Router();

router.use('/mesen-collection', mesenCollectionRouter);
router.use('', transvidanRouter);

export default router;

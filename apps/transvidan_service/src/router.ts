import express from 'express';
import transvidanRouter from './controllers/transvidan/router';
import mesenCollectionRouter from './controllers/mesen_collection/router';
import enrollmentRouter from './controllers/enrollment/router';
import procedureCollectionRouter from './controllers/procedure_collection/router';

const router = express.Router();

router.use('', transvidanRouter);
router.use('/mesen-collection', mesenCollectionRouter);
router.use('/enrollment', enrollmentRouter);
router.use('/procedure-collection', procedureCollectionRouter);

export default router;

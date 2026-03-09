import express from 'express';
import Handler from './handler';
import validateMesenCollection from './validation';

const newHandler = new Handler();
const router = express.Router();

router.get('/list', newHandler.list);
router.post('/create', validateMesenCollection, newHandler.create);
router.get('/:id', newHandler.get);
router.post('/:id/update', validateMesenCollection, newHandler.update);
router.delete('/:id/delete', newHandler.delete);

export default router;

import express from 'express';
import Handler from './handler';
import { authentication } from "@transcell-backend/shared-utils";
const newHandler = new Handler();
const router = express.Router();

router.post('/', authentication, newHandler.createToken);

export default router;
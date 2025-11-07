import express from 'express';
import livekitRouter from './controllers/livekit/route';
import telephonyRouter from './controllers/telephony/route'; 
// import telephonyServerRouter from './controllers/telephony/server_route';

const router = express.Router();


router.use('/livekit', livekitRouter);
router.use('/', telephonyRouter);



export default router;
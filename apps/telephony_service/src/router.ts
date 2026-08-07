import express from 'express';
import livekitRouter from './controllers/livekit/route';
import telephonyRouter from './controllers/telephony/route'; 
import aiAgentRouter from './controllers/ai_agent/route';

const router = express.Router();


router.use('/livekit', livekitRouter);
router.use('/ai-calling', aiAgentRouter);
router.use('/', telephonyRouter);



export default router;
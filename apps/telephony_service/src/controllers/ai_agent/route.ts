import express from 'express';
import AIAgentHandler from './handler';
import { authentication } from "@transcell-backend/shared-utils";

const aiAgentHandler = new AIAgentHandler();
const router = express.Router();

// AI calling endpoints
router.post('/initiate', authentication, aiAgentHandler.initiateAICall.bind(aiAgentHandler));
router.post('/end', authentication, aiAgentHandler.endAICall.bind(aiAgentHandler));
router.get('/session', authentication, aiAgentHandler.getSessionStatus.bind(aiAgentHandler));
router.get('/transcript/:lead_id', authentication, aiAgentHandler.getTranscript.bind(aiAgentHandler));
router.post('/tools/:tool_name', authentication, aiAgentHandler.executeTool.bind(aiAgentHandler));
router.put('/calling-mode', authentication, aiAgentHandler.updateCallingMode.bind(aiAgentHandler));
router.get('/statistics', authentication, aiAgentHandler.getStatistics.bind(aiAgentHandler));

export default router;

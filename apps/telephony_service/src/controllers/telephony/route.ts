import express from 'express';
import Handler from './handler';
import { authentication } from "@transcell-backend/shared-utils";
const newHandler = new Handler();
const router = express.Router();

router.post('/', authentication, newHandler.createToken);

// Server API routes from server.ts
router.all('/get-websocket-url', newHandler.getWebSocketUrl);
router.get('/session/:sessionId', newHandler.getSession);
router.get('/sessions', newHandler.getAllSessions);
router.post('/exotel/callback', newHandler.exotelCallback);
router.get('/health', newHandler.health);
router.all('/test-exotel', newHandler.testExotel);
router.post('/outgoing-call', newHandler.outgoingCall);
router.post('/end-call', newHandler.endCall);
router.post('/end-call/:sessionId', newHandler.endCall);
router.delete('/session/:sessionId', newHandler.endCall);

export default router;
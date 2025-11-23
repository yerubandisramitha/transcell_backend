const { AccessToken } = require("livekit-server-sdk");
import { GlobalEnv } from '../../config/env';
import { createWebSocketSession, getSessionData, getSessions, endCall, logger } from './server_handlers';
import { ExotelProvider } from './exotel';

class Handler {

    async createToken(req: any, res: any) {
        try {
            // const { agent_id, company_id } = req.body;

            // if (!agent_id) {
            //     return res.status(400).json({ error: 'Agent ID is required' });
            // }

            // const agent_config = await agentConfigService.getById(parseInt(agent_id));

            // if (!agent_config) {
            //     return res.status(404).json({ error: 'Agent config not found' });
            // }

            // if(company_id){
            //     agent_config.company_id = parseInt(company_id);
            // }

            // Generate a random room name
            const roomName = Math.random().toString(36).slice(7);
            const apiKey = GlobalEnv?.LIVEKIT_API_KEY;
            const apiSecret = GlobalEnv?.LIVEKIT_API_SECRET;
            
            if (!apiKey || !apiSecret) {
                return res.status(500).json({ error: "LIVEKIT_API_KEY and LIVEKIT_API_SECRET must be set" });
            }

            // Create metadata using the shared function
            // const metadata = await createCallMetadata(agent_config);

            const tokenData = {
                identity: "human",
                // metadata: metadata,
            }

            const at = new AccessToken(apiKey, apiSecret, tokenData);
            at.addGrant({
                room: roomName,
                roomJoin: true,
                canPublish: true,
                canPublishData: true,
                canSubscribe: true,
                canUpdateOwnMetadata: true,
            });

            const result = {
                success: true,
                accessToken: await at.toJwt(),
                url: GlobalEnv.LIVEKIT_URL,
            };
            

            res.status(200).json(result);
        } catch (error:any) {
            console.error('Error in createToken handler:', error);
            res.status(500).json({ error: error.message });
        }
    }

    // Get WebSocket URL endpoint - supports both GET and POST
    async getWebSocketUrl(req: any, res: any) {
        try {
            const payload = req.method === 'GET' ? req.query : req.body;
            
            const requestData = {
                ...payload,
            };
            
            const response = await createWebSocketSession(requestData);
            res.json({ url: response.websocket_url, session_id: response.session_id });
        } catch (error: any) {
            logger.error(`Error handling provider route: ${error.message}`);
            res.status(500).json({ error: `Failed to process request: ${error.message}` });
        }
    }

    // Get session by ID
    async getSession(req: any, res: any) {
        const { sessionId } = req.params;
        const sessionData = getSessionData(sessionId);

        if (!sessionData) {
            return res.status(404).json({ error: 'Session not found' });
        }

        res.json(sessionData);
    }

    // Get all sessions
    async getAllSessions(req: any, res: any) {
        const sessionsData = getSessions();
        res.json(sessionsData);
    }

    // Exotel callback endpoint
    async exotelCallback(req: any, res: any) {
        try {
            logger.info(`Exotel status callback: ${JSON.stringify(req.body)}`);
            res.json({ ok: true });
        } catch (e) {
            res.status(200).end();
        }
    }

    // Health check endpoint
    async health(req: any, res: any) {
        const healthData = getSessions();
        res.json({
            status: 'healthy',
            total_sessions: healthData.total_sessions,
            active_sessions: healthData.active_sessions,
            timestamp: new Date().toISOString()
        });
    }

    // Test endpoint for Exotel
    async testExotel(req: any, res: any) {
        logger.info(`=== EXOTEL TEST ENDPOINT HIT ===`);
        logger.info(`Method: ${req.method}`);
        logger.info(`Headers: ${JSON.stringify(req.headers)}`);
        logger.info(`Query: ${JSON.stringify(req.query)}`);
        logger.info(`Body: ${JSON.stringify(req.body)}`);
        logger.info(`=== END TEST ENDPOINT ===`);
        
        res.json({
            success: true,
            message: 'Exotel test endpoint reached successfully',
            timestamp: new Date().toISOString()
        });
    }

    // Create outbound call
    async outgoingCall(req: any, res: any) {
        try {
            const { to_number, from_number, custom_fields = {} } = req.body || {};
            if (!to_number) {
                return res.status(400).json({ error: 'to_number is required' });
            }

            const result = await ExotelProvider.startOutboundCall(
                { to_number, from_number, custom_fields }, 
                logger, 
                {}
            );
            
            return res.json({ 
                success: true, 
                provider: 'exotel', 
                request: result.request, 
                response: result.response 
            });
        } catch (error: any) {
            logger.error(`/outgoing-call error: ${error.message}`);
            res.status(500).json({ error: error.message });
        }
    }

    // End/terminate a call
    async endCall(req: any, res: any) {
        try {
            // Support both GET (query params) and POST (body)
            const queryParams = req.query || {};
            const bodyParams = req.body || {};
            const params = req.params || {};
            
            // Combine all sources
            const allParams = { ...queryParams, ...bodyParams, ...params };
            
            // Extract sessionId from various possible field names
            const targetSessionId = params.sessionId || 
                                   allParams.session_id || 
                                   allParams.sessionId;
            
            // Extract callId/CallSid from various possible field names
            const targetCallId = allParams.CallSid ||  // Exotel format
                                allParams.callSid ||   // camelCase variant
                                allParams.call_id || 
                                allParams.callId;

            if (!targetSessionId && !targetCallId) {
                return res.status(400).json({ 
                    error: 'session_id or CallSid/call_id is required' 
                });
            }

            const result = await endCall(targetSessionId, targetCallId);
            return res.json(result);
        } catch (error: any) {
            logger.error(`/end-call error: ${error.message}`);
            res.status(500).json({ error: error.message });
        }
    }
}

export default Handler

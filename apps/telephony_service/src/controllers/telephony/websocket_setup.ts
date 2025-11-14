import { Server as HTTPServer } from 'http';
import { activeSessions, sessions, logger } from './server_handlers';

const WebSocket = require('ws');
const { Server: WebSocketServer } = require('ws');

// WebSocket message handler - delegates to provider adapter
async function handleWebSocketMessage(session: any, message: any) {
    try {
        const data = JSON.parse(message);
        if (!session.providerAdapter || typeof session.providerAdapter.handleIncomingMessage !== 'function') {
            logger.warn(`No provider adapter to handle message for session ${session.sessionId}`);
            return;
        }
        await session.providerAdapter.handleIncomingMessage(session, data, logger);

    } catch (error: any) {
        if (error instanceof SyntaxError) {
            logger.error(`❌ Invalid JSON from session ${session.sessionId}: ${error.message}`);
        } else {
            logger.error(`❌ Error processing message from session ${session.sessionId}: ${error.message}`);
        }
    }
}

// Simple path-based session ID extraction
function extractSessionIdFromPath(url: any) {
    // Handle paths like /audio-stream/session-id or /audio-stream/id1/id2/id3
    const pathMatch = url.match(/\/audio-stream\/([^\/\?]+)(?:\/([^\/\?]+))?(?:\/([^\/\?]+))?/);
    if (pathMatch) {
        const sessionId = pathMatch[1];
        
        logger.info(`Extracted from path - Session ID: ${sessionId}`);
        
        return { sessionId };
    }
    return null;
}

/**
 * Setup WebSocket server on the provided HTTP server
 */
export function setupWebSocketServer(httpServer: HTTPServer) {
    const wss = new WebSocketServer({ 
        server: httpServer,
        // No path restriction - handle all WebSocket connections and parse path manually
    });

    // WebSocket connection handler
    wss.on('connection', (ws: any, req: any) => {
        logger.info(`WebSocket connection attempt from ${req.connection.remoteAddress}`);
        logger.info(`WebSocket URL: ${req.url}`);
        logger.info(`WebSocket headers: ${JSON.stringify(req.headers)}`);
        
        // Extract session ID from path: /audio-stream/session-id
        const pathInfo = extractSessionIdFromPath(req.url);
        const sessionId = pathInfo?.sessionId;

        logger.info(`Extracted session ID from path: ${sessionId}`);
        logger.info(`Active sessions: ${Array.from(activeSessions.keys())}`);

        if (!sessionId) {
            logger.error(`No session ID found in path. Expected format: /audio-stream/session-id`);
            ws.close(1008, 'Invalid path format');
            return;
        }

        if (!activeSessions.has(sessionId)) {
            logger.error(`Invalid session ID: ${sessionId}`);
            logger.error(`Available sessions: ${Array.from(activeSessions.keys())}`);
            ws.close(1008, 'Invalid session');
            return;
        }

        const session = activeSessions.get(sessionId);
        session.setWebSocket(ws);

        // Update session status
        const sessionData = sessions.get(sessionId);
        if (sessionData) {
            sessionData.status = 'connected';
            sessionData.connected_at = new Date().toISOString();
        }

        // Log successful connection - don't send custom welcome message
        // Exotel will send its own 'connected' event
        logger.info(`🎉 Provider connected via WebSocket: ${sessionId} (provider=${session.providerName})`);

        // Monitor connection health
        const connectionHealthInterval = setInterval(() => {
            if (ws.readyState === WebSocket.OPEN) {
                logger.debug(`WebSocket health check for session ${sessionId}: connection healthy`);
            } else {
                logger.warn(`WebSocket health check for session ${sessionId}: connection not healthy, state: ${ws.readyState}`);
                clearInterval(connectionHealthInterval);
            }
        }, 15000); // Check every 15 seconds

        // Clean up health monitoring on close
        ws.on('close', () => {
            clearInterval(connectionHealthInterval);
        });

        // Handle incoming messages
        ws.on('message', (message: any) => {
            logger.debug(`Received WebSocket message for session ${sessionId}: ${message.toString().substring(0, 100)}...`);
            handleWebSocketMessage(session, message.toString());
        });

        // Handle connection close
        ws.on('close', async (code: any, reason: any) => {
            logger.warn(`Exotel WebSocket disconnected: ${sessionId}, code: ${code}, reason: ${reason}`);
            await session.close();
            activeSessions.delete(sessionId);
            if (sessions.has(sessionId)) {
                sessions.get(sessionId).status = 'disconnected';
                sessions.get(sessionId).disconnected_at = new Date().toISOString();
                sessions.get(sessionId).disconnect_code = code;
                sessions.get(sessionId).disconnect_reason = reason?.toString();
            }
        });

        // Handle errors
        ws.on('error', (error: any) => {
            logger.error(`WebSocket error for session ${sessionId}: ${error.message}`);
        });

        // Handle ping/pong for connection health
        ws.on('ping', (data: any) => {
            logger.debug(`Received WebSocket ping from session ${sessionId}`);
            ws.pong(data);
        });

        ws.on('pong', (data: any) => {
            logger.debug(`Received WebSocket pong from session ${sessionId}`);
        });
    });

    logger.info('WebSocket server setup complete');
    return wss;
}


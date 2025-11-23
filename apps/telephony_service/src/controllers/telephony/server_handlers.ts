import { ScellcareLead } from '@transcell-backend/shared-utils';
import { getOne,updateDocument } from '@transcell-backend/shared-utils';
import { ExotelProvider } from './exotel';
import { TelephonySession } from './server';
const { v4: uuidv4 } = require('uuid');
const winston = require('winston');
import { GlobalEnv } from '../../config/env';

// Configure logging
export const logger = winston.createLogger({
    level: 'info',
    format: winston.format.combine(
        winston.format.timestamp(),
        winston.format.printf(({ timestamp, level, message }: any) => {
            return `${timestamp} - ${level.toUpperCase()} - ${message}`;
        })
    ),
    transports: [
        new winston.transports.Console(),
    ]
});

// Global storage
export const sessions = new Map();
export const activeSessions = new Map();

// Helpers to build public URLs
function buildPublicBase(protocolPreference: any) {
    const host = GlobalEnv.PUBLIC_HOSTNAME || 'localhost';
    if (protocolPreference === 'ws') {
        return `ws://${host}`;
    } else {
        return `http://${host}`;
    }
}

function buildWsUrl(sessionId: any) {
    return `${buildPublicBase('ws')}/audio-stream/${sessionId}`;
}

/**
 * Create WebSocket session
 */
export async function createWebSocketSession(requestData: any) {
    try {
        const providerName = 'exotel';
        const providerAdapter = ExotelProvider;
        const agentId = null;

        const sanitizePhoneNumber = (phone: any) => {
            if (typeof phone !== 'string') return phone;
            return phone.replace(/^0+/, '');
        };

        const sanitizedCallFrom = sanitizePhoneNumber(requestData.CallFrom);

        let lead: any = await getOne(ScellcareLead, { "mobile_number": sanitizedCallFrom });

        await updateDocument(ScellcareLead, { "mobile_number": sanitizedCallFrom }, { call_sid: requestData.CallSid });


        console.log('lead roomName', lead?.live_room_name);

        // Generate or reuse session ID and room name
        const providedSessionId = requestData.session_id || requestData.sessionId;
        const sessionId = providedSessionId || uuidv4();
        const roomName = lead?.live_room_name || `${providerName}-call-${sessionId.slice(0, 8)}`;

        // Store session metadata
        const sessionData = {
            https_url: requestData.https_url || '',
            call_id: requestData.call_id || requestData.CallSid,
            user_id: requestData.user_id || requestData.From,
            room_name: roomName,
            created_at: new Date().toISOString(),
            status: 'created',
            expires_at: new Date(Date.now() + 60 * 60 * 1000).toISOString(), // 1 hour
            provider: providerName,
            exotel_data: {
                CallSid: requestData.CallSid,
                CallFrom: requestData.CallFrom,
                CallTo: requestData.CallTo,
                Direction: requestData.Direction,
                From: requestData.From,
                To: requestData.To
            }
        };

        sessions.set(sessionId, sessionData);

        // Create session object with LiveKit integration (only if new)
        let session = activeSessions.get(sessionId);
        if (!session) {
            session = new TelephonySession(sessionId, roomName, providerName, providerAdapter, agentId);
            activeSessions.set(sessionId, session);
        }

        await session.connectToLiveKitRoom();

        // Generate WebSocket URL (path-based session ID since Exotel strips query parameters)
        const wsUrl = buildWsUrl(sessionId);

        logger.info(`WebSocket URL with path-based session ID: ${wsUrl}`);
        logger.info(`Created session ${sessionId} (provider=${providerName}, agentId=${agentId}) with LiveKit room ${roomName} for call ${requestData.CallSid}`);
        logger.info(`Generated WebSocket URL: ${wsUrl}`);

        return {
            success: true,
            websocket_url: wsUrl,
            session_id: sessionId,
            room_name: roomName,
            expires_in: 3600
        };

    } catch (error: any) {
        logger.error(`Error creating session: ${error.message}`);
        throw error;
    }
}

/**
 * Get session by ID
 */
export function getSession(sessionId: any) {
    return activeSessions.get(sessionId);
}

/**
 * Get session data with runtime info
 */
export function getSessionData(sessionId: any) {
    const sessionData = sessions.get(sessionId);

    if (!sessionData) {
        return null;
    }

    const responseData = { ...sessionData };

    // Add runtime info
    const activeSession = activeSessions.get(sessionId);
    if (activeSession) {
        const WebSocket = require('ws');
        responseData.is_active = activeSession.isActive;
        responseData.websocket_connected = activeSession.websocket !== null &&
            activeSession.websocket.readyState === WebSocket.OPEN;
        responseData.queue_size = activeSession.audioInputQueue.length;
        responseData.livekit_connected = activeSession.liveKitRoom !== null;
    }

    return responseData;
}

/**
 * Get all sessions
 */
export function getSessions() {
    return {
        total_sessions: sessions.size,
        active_sessions: activeSessions.size,
        sessions: Object.fromEntries(sessions)
    };
}

/**
 * End/terminate a call session
 * @param {string} sessionId - Session ID to end
 * @param {string} callId - Optional call ID (CallSid) to find session
 */
export async function endCall(sessionId?: string, callId?: string) {
    try {
        let targetSessionId = sessionId;

        // If sessionId not provided, try to find by callId
        if (!targetSessionId && callId) {
            for (const [sid, sessionData] of sessions.entries()) {
                if (sessionData.call_id === callId || 
                    sessionData.exotel_data?.CallSid === callId) {
                    targetSessionId = sid;
                    break;
                }
            }
        }

        if (!targetSessionId) {
            throw new Error('Session not found. Please provide sessionId or callId');
        }

        // Get active session and close it
        const activeSession = activeSessions.get(targetSessionId);
        if (activeSession) {
            await activeSession.close();
            activeSessions.delete(targetSessionId);
            logger.info(`Ended active session: ${targetSessionId}`);
        }

        // Update session data status
        const sessionData = sessions.get(targetSessionId);
        if (sessionData) {
            sessionData.status = 'ended';
            sessionData.ended_at = new Date().toISOString();
            logger.info(`Marked session as ended: ${targetSessionId}`);
        }

        return {
            success: true,
            session_id: targetSessionId,
            message: 'Call ended successfully'
        };
    } catch (error: any) {
        logger.error(`Error ending call: ${error.message}`);
        throw error;
    }
}

/**
 * Cleanup expired sessions
 */
export async function cleanupExpiredSessions() {
    const currentTime = new Date();
    const expiredSessions = [];

    for (const [sessionId, sessionData] of sessions.entries()) {
        try {
            const expiresAt = new Date(sessionData.expires_at);
            if (currentTime > expiresAt) {
                expiredSessions.push(sessionId);
            }
        } catch (error: any) {
            logger.error(`Error checking expiry for session ${sessionId}: ${error.message}`);
        }
    }

    for (const sessionId of expiredSessions) {
        logger.info(`Cleaning up expired session: ${sessionId}`);
        sessions.delete(sessionId);
        if (activeSessions.has(sessionId)) {
            await activeSessions.get(sessionId).close();
            activeSessions.delete(sessionId);
        }
    }
}

// Start periodic cleanup every 10 minutes
setInterval(cleanupExpiredSessions, 10 * 60 * 1000);


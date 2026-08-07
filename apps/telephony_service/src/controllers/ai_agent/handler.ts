import AITelecallingService from './service';
import { ExotelProvider } from '../telephony/exotel';
import { ConversationManager } from './conversation_manager';
import { AILiveKitBridge } from './livekit_bridge';
import { GlobalEnv } from '../../config/env';

const winston = require('winston');

const logger = winston.createLogger({
    level: 'info',
    format: winston.format.combine(
        winston.format.timestamp(),
        winston.format.printf(({ timestamp, level, message }: any) => {
            return `${timestamp} - ${level.toUpperCase()} - [AIAgentHandler] ${message}`;
        })
    ),
    transports: [new winston.transports.Console()]
});

// Store active AI sessions
const activeAISessions = new Map<number, { conversationManager: ConversationManager, livekitBridge: AILiveKitBridge }>();

class AIAgentHandler {
    private telecallingService: AITelecallingService;

    constructor() {
        this.telecallingService = new AITelecallingService();
    }

    /**
     * Initiate an AI call to a lead
     */
    async initiateAICall(req: any, res: any) {
        try {
            const { lead_id, to_number, from_number } = req.body;

            if (!lead_id || !to_number) {
                return res.status(400).json({
                    success: false,
                    error: 'lead_id and to_number are required'
                });
            }

            logger.info(`Initiating AI call to lead ${lead_id} at ${to_number}`);

            // Get lead info
            const lead = await this.telecallingService.getLeadInfo(lead_id);

            if (!lead) {
                return res.status(404).json({
                    success: false,
                    error: 'Lead not found'
                });
            }

            // Ensure calling_mode is 'ai' or 'hybrid' for this AI call
            if (lead.calling_mode !== 'ai' && lead.calling_mode !== 'hybrid') {
                logger.info(`Setting calling_mode to 'ai' for lead ${lead_id}`);
                const { ScellcareLead } = require('@transcell-backend/shared-utils');
                const { updateDocument } = require('@transcell-backend/shared-utils');
                await updateDocument(ScellcareLead, { id: lead_id }, {
                    calling_mode: 'ai',
                    updated_at: new Date()
                });
            }

            // Generate or get existing room name for this lead
            const roomName = lead.live_room_name || `ai-call-${lead_id}-${Date.now()}`;

            // Fetch existing call history first
            const existingCallHistory = lead.ai_call_metadata?.call_history || [];

            // Reset active call metadata for the new call attempt while preserving call history
            await this.telecallingService.updateCallMetadata(lead_id, {
                ai_call_status: 'in-progress',
                call_started_at: new Date(),
                conversation_stage: 'greeting',
                wrong_number: false,
                call_later_requested: false,
                brochure_sent: false,
                assigned_to_human: false,
                edd: null,
                hospital_name: null,
                hospital_city: null,
                call_ended_at: null,
                call_duration_seconds: null,
                transcript: [],
                call_history: existingCallHistory
            });

            // Update lead with room name
            const { ScellcareLead } = require('@transcell-backend/shared-utils');
            const { updateDocument } = require('@transcell-backend/shared-utils');
            await updateDocument(ScellcareLead, { id: lead_id }, {
                live_room_name: roomName,
                updated_at: new Date()
            });

            logger.info(`🤖 Setting up AI agent for lead ${lead_id} in room ${roomName}`);

            // Initialize Conversation Manager with Gemini
            const conversationManager = new ConversationManager(
                GlobalEnv.GEMINI_API_KEY,
                GlobalEnv.GEMINI_MODEL || 'gemini-2.0-flash-exp',
                lead_id,
                lead.mother_name || 'there'
            );

            await conversationManager.initialize();

            // Initialize LiveKit Bridge to connect AI agent to room
            const livekitBridge = new AILiveKitBridge(
                roomName,
                lead_id,
                conversationManager
            );

            await livekitBridge.connect();

            // Store active session
            activeAISessions.set(lead_id, { conversationManager, livekitBridge });

            logger.info(`🤖 AI agent connected to LiveKit room ${roomName}`);

            // Initiate outbound call via Exotel (this will connect the human to the same LiveKit room)
            const callResult = await ExotelProvider.startOutboundCall(
                {
                    to_number,
                    from_number,
                    custom_fields: {
                        lead_id,
                        calling_mode: 'ai'
                    }
                },
                logger,
                {}
            );

            logger.info(`AI call initiated for lead ${lead_id}: ${JSON.stringify(callResult)}`);

            // We removed the setTimeout here. The greeting will be triggered by AILiveKitBridge
            // when the human actually connects to the room.

            return res.json({
                success: true,
                lead_id,
                room_name: roomName,
                call_result: callResult,
                message: 'AI call initiated successfully'
            });

        } catch (error: any) {
            logger.error(`Error initiating AI call: ${error.message}`);
            return res.status(500).json({
                success: false,
                error: error.message
            });
        }
    }

    /**
     * Get AI call session status
     */
    async getSessionStatus(req: any, res: any) {
        try {
            const { session_id, lead_id } = req.query;

            if (!session_id && !lead_id) {
                return res.status(400).json({
                    success: false,
                    error: 'session_id or lead_id is required'
                });
            }

            let leadInfo = null;

            if (lead_id) {
                leadInfo = await this.telecallingService.getLeadInfo(parseInt(lead_id));
            }

            return res.json({
                success: true,
                session_id,
                lead_id,
                lead_info: leadInfo ? {
                    id: leadInfo.id,
                    calling_mode: leadInfo.calling_mode,
                    ai_call_status: leadInfo.ai_call_status,
                    ai_call_metadata: leadInfo.ai_call_metadata,
                    ai_qualification_data: leadInfo.ai_qualification_data
                } : null
            });

        } catch (error: any) {
            logger.error(`Error getting session status: ${error.message}`);
            return res.status(500).json({
                success: false,
                error: error.message
            });
        }
    }

    /**
     * Get conversation transcript
     */
    async getTranscript(req: any, res: any) {
        try {
            const { lead_id } = req.params;

            if (!lead_id) {
                return res.status(400).json({
                    success: false,
                    error: 'lead_id is required'
                });
            }

            const lead = await this.telecallingService.getLeadInfo(parseInt(lead_id));

            if (!lead) {
                return res.status(404).json({
                    success: false,
                    error: 'Lead not found'
                });
            }

            const transcript = lead.ai_call_metadata?.transcript || [];

            return res.json({
                success: true,
                lead_id: parseInt(lead_id),
                transcript,
                call_metadata: lead.ai_call_metadata
            });

        } catch (error: any) {
            logger.error(`Error getting transcript: ${error.message}`);
            return res.status(500).json({
                success: false,
                error: error.message
            });
        }
    }

    /**
     * Manually execute a tool (for testing)
     */
    async executeTool(req: any, res: any) {
        try {
            const { tool_name } = req.params;
            const params = req.body;

            logger.info(`Manually executing tool: ${tool_name} with params: ${JSON.stringify(params)}`);

            let result: any;

            switch (tool_name) {
                case 'update_lead_details':
                    result = await this.telecallingService.updateLeadDetails(params);
                    break;

                case 'mark_wrong_number':
                    result = await this.telecallingService.markWrongNumber(params);
                    break;

                case 'mark_call_later':
                    result = await this.telecallingService.markCallLater(params);
                    break;

                case 'mark_lead_not_interested':
                    result = await this.telecallingService.markLeadNotInterested(params);
                    break;

                case 'send_offer_brochure':
                    result = await this.telecallingService.sendOfferBrochure(params);
                    break;

                case 'assign_to_human_telecaller':
                    result = await this.telecallingService.assignToHumanTelecaller(params);
                    break;

                default:
                    return res.status(400).json({
                        success: false,
                        error: `Unknown tool: ${tool_name}`
                    });
            }

            return res.json({
                success: true,
                tool: tool_name,
                result
            });

        } catch (error: any) {
            logger.error(`Error executing tool: ${error.message}`);
            return res.status(500).json({
                success: false,
                error: error.message
            });
        }
    }

    /**
     * Update lead calling mode
     */
    async updateCallingMode(req: any, res: any) {
        try {
            const { lead_id, calling_mode } = req.body;

            if (!lead_id || !calling_mode) {
                return res.status(400).json({
                    success: false,
                    error: 'lead_id and calling_mode are required'
                });
            }

            const parsedLeadId = parseInt(lead_id as string, 10);
            if (isNaN(parsedLeadId)) {
                return res.status(400).json({
                    success: false,
                    error: 'lead_id must be a valid number'
                });
            }

            if (!['human', 'ai', 'hybrid'].includes(calling_mode)) {
                return res.status(400).json({
                    success: false,
                    error: 'calling_mode must be one of: human, ai, hybrid'
                });
            }

            const { updateDocument } = require('@transcell-backend/shared-utils');
            const { ScellcareLead } = require('@transcell-backend/shared-utils');

            await updateDocument(ScellcareLead, { id: parsedLeadId }, {
                calling_mode,
                updated_at: new Date()
            });

            logger.info(`Updated calling mode for lead ${lead_id} to ${calling_mode}`);

            return res.json({
                success: true,
                lead_id,
                calling_mode,
                message: 'Calling mode updated successfully'
            });

        } catch (error: any) {
            logger.error(`Error updating calling mode: ${error.message}`);
            return res.status(500).json({
                success: false,
                error: error.message
            });
        }
    }

    /**
     * End an active AI call
     */
    async endAICall(req: any, res: any) {
        try {
            const { lead_id } = req.body;

            if (!lead_id) {
                return res.status(400).json({
                    success: false,
                    error: 'lead_id is required'
                });
            }

            const leadIdNum = parseInt(lead_id);
            const session = activeAISessions.get(leadIdNum);

            if (!session) {
                return res.status(404).json({
                    success: false,
                    error: 'No active AI session found for this lead'
                });
            }

            logger.info(`Ending AI call for lead ${lead_id}`);

            // Disconnect LiveKit bridge
            await session.livekitBridge.disconnect();

            // End conversation
            await session.conversationManager.endConversation();

            // Remove from active sessions
            activeAISessions.delete(leadIdNum);

            // Update lead status
            await this.telecallingService.updateCallMetadata(leadIdNum, {
                ai_call_status: 'completed',
                call_ended_at: new Date()
            });

            return res.json({
                success: true,
                lead_id,
                message: 'AI call ended successfully'
            });

        } catch (error: any) {
            logger.error(`Error ending AI call: ${error.message}`);
            return res.status(500).json({
                success: false,
                error: error.message
            });
        }
    }

    /**
     * Get AI calling statistics
     */
    async getStatistics(req: any, res: any) {
        try {
            const { ScellcareLead } = require('@transcell-backend/shared-utils');

            // Get aggregate statistics
            const totalAICalls = await ScellcareLead.countDocuments({
                ai_call_attempts: { $gt: 0 }
            });

            const completedCalls = await ScellcareLead.countDocuments({
                ai_call_status: 'completed'
            });

            const inProgressCalls = await ScellcareLead.countDocuments({
                ai_call_status: 'in-progress'
            });

            const interestedLeads = await ScellcareLead.countDocuments({
                'ai_call_metadata.interested': true
            });

            const assignedToHuman = await ScellcareLead.countDocuments({
                'ai_call_metadata.assigned_to_human': true
            });

            const notInterested = await ScellcareLead.countDocuments({
                'ai_qualification_data.interest_level': 'not-interested'
            });

            return res.json({
                success: true,
                statistics: {
                    total_ai_calls: totalAICalls,
                    completed_calls: completedCalls,
                    in_progress_calls: inProgressCalls,
                    interested_leads: interestedLeads,
                    assigned_to_human: assignedToHuman,
                    not_interested: notInterested
                }
            });

        } catch (error: any) {
            logger.error(`Error getting statistics: ${error.message}`);
            return res.status(500).json({
                success: false,
                error: error.message
            });
        }
    }
}

export default AIAgentHandler;

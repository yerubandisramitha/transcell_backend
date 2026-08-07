import { ScellcareLead } from '@transcell-backend/shared-utils';
import { getOne, updateDocument } from '@transcell-backend/shared-utils';
import {
    UpdateLeadDetailsParams,
    MarkCallLaterParams,
    MarkNotInterestedParams,
    LeadToolParams
} from './types';

const winston = require('winston');

const logger = winston.createLogger({
    level: 'info',
    format: winston.format.combine(
        winston.format.timestamp(),
        winston.format.printf(({ timestamp, level, message }: any) => {
            return `${timestamp} - ${level.toUpperCase()} - [AITelecallingService] ${message}`;
        })
    ),
    transports: [new winston.transports.Console()]
});

class AITelecallingService {

    /**
     * Update lead details with information gathered during the call
     */
    async updateLeadDetails(params: UpdateLeadDetailsParams): Promise<{ success: boolean; message: string }> {
        try {
            const { lead_id, delivery_due_date, hospital_name, hospital_city } = params;

            logger.info(`Updating lead details for lead_id: ${lead_id}`);

            const updateData: any = {
                updated_at: new Date()
            };

            // Update delivery due date if provided
            if (delivery_due_date) {
                updateData.delivery_due_date = delivery_due_date;
                updateData['ai_qualification_data.edd'] = delivery_due_date;
                updateData['ai_call_metadata.edd'] = delivery_due_date;
            }

            // Update hospital information if provided
            if (hospital_name || hospital_city) {
                const hospitalInfo: any = {};
                if (hospital_name) {
                    hospitalInfo.name = hospital_name;
                    updateData['ai_qualification_data.hospital_name'] = hospital_name;
                    updateData['ai_call_metadata.hospital_name'] = hospital_name;
                }
                if (hospital_city) {
                    hospitalInfo.city = hospital_city;
                    updateData['ai_qualification_data.hospital_city'] = hospital_city;
                    updateData['ai_call_metadata.hospital_city'] = hospital_city;
                }
                updateData.hospital_info = hospitalInfo;
            }

            // Update conversation stage
            updateData['ai_call_metadata.conversation_stage'] = 'qualification';

            await updateDocument(ScellcareLead, { id: lead_id }, updateData);

            logger.info(`Successfully updated lead details for lead_id: ${lead_id}`);

            return {
                success: true,
                message: 'Lead details updated successfully'
            };

        } catch (error: any) {
            logger.error(`Error updating lead details: ${error.message}`);
            return {
                success: false,
                message: `Failed to update lead details: ${error.message}`
            };
        }
    }

    /**
     * Mark lead as wrong number
     */
    async markWrongNumber(params: LeadToolParams): Promise<{ success: boolean; message: string }> {
        try {
            const { lead_id } = params;

            logger.info(`Marking wrong number for lead_id: ${lead_id}`);

            const updateData = {
                lead_status: 'wrong-number',
                'ai_call_metadata.wrong_number': true,
                'ai_call_metadata.conversation_stage': 'completed',
                'ai_call_metadata.call_ended_at': new Date(),
                ai_call_status: 'completed',
                updated_at: new Date()
            };

            await updateDocument(ScellcareLead, { id: lead_id }, updateData);

            logger.info(`Successfully marked wrong number for lead_id: ${lead_id}`);

            return {
                success: true,
                message: 'Marked as wrong number. Please end the call politely.'
            };

        } catch (error: any) {
            logger.error(`Error marking wrong number: ${error.message}`);
            return {
                success: false,
                message: `Failed to mark wrong number: ${error.message}`
            };
        }
    }

    /**
     * Mark lead for follow-up call later
     */
    async markCallLater(params: MarkCallLaterParams): Promise<{ success: boolean; message: string }> {
        try {
            const { lead_id, follow_up_date, reason } = params;

            logger.info(`Marking call later for lead_id: ${lead_id}, follow_up: ${follow_up_date}`);

            // Parse follow_up_date (handle natural language or ISO format)
            let followUpDateTime: Date;
            try {
                followUpDateTime = new Date(follow_up_date);
                if (isNaN(followUpDateTime.getTime())) {
                    // If invalid date, set to 1 day from now
                    followUpDateTime = new Date();
                    followUpDateTime.setDate(followUpDateTime.getDate() + 1);
                }
            } catch {
                followUpDateTime = new Date();
                followUpDateTime.setDate(followUpDateTime.getDate() + 1);
            }

            const updateData = {
                call_outcome: 'follow-up',
                follow_up_date: followUpDateTime.toISOString(),
                follow_up_details: [{
                    date: followUpDateTime.toISOString(),
                    reason: reason,
                    type: 'ai-call',
                    created_at: new Date()
                }],
                'ai_call_metadata.call_later_requested': true,
                'ai_call_metadata.conversation_stage': 'completed',
                'ai_call_metadata.call_ended_at': new Date(),
                ai_call_status: 'completed',
                updated_at: new Date()
            };

            await updateDocument(ScellcareLead, { id: lead_id }, updateData);

            logger.info(`Successfully marked call later for lead_id: ${lead_id}`);

            return {
                success: true,
                message: `Follow-up scheduled for ${followUpDateTime.toLocaleString()}. Please end the call politely.`
            };

        } catch (error: any) {
            logger.error(`Error marking call later: ${error.message}`);
            return {
                success: false,
                message: `Failed to mark call later: ${error.message}`
            };
        }
    }

    /**
     * Mark lead as not interested
     */
    async markLeadNotInterested(params: MarkNotInterestedParams): Promise<{ success: boolean; message: string }> {
        try {
            const { lead_id, reason } = params;

            logger.info(`Marking not interested for lead_id: ${lead_id}`);

            const updateData = {
                call_outcome: 'not-interested',
                call_remarks: reason || 'Not interested in cord blood banking',
                'ai_qualification_data.interest_level': 'not-interested',
                'ai_call_metadata.interested': false,
                'ai_call_metadata.conversation_stage': 'completed',
                'ai_call_metadata.call_ended_at': new Date(),
                ai_call_status: 'completed',
                updated_at: new Date()
            };

            await updateDocument(ScellcareLead, { id: lead_id }, updateData);

            logger.info(`Successfully marked not interested for lead_id: ${lead_id}`);

            return {
                success: true,
                message: 'Lead marked as not interested. Please end the call politely.'
            };

        } catch (error: any) {
            logger.error(`Error marking not interested: ${error.message}`);
            return {
                success: false,
                message: `Failed to mark not interested: ${error.message}`
            };
        }
    }

    /**
     * Send offer brochure to lead
     */
    async sendOfferBrochure(params: LeadToolParams): Promise<{ success: boolean; message: string }> {
        try {
            const { lead_id } = params;

            logger.info(`Sending offer brochure to lead_id: ${lead_id}`);

            // Get lead details for email/WhatsApp
            const lead: any = await getOne(ScellcareLead, { id: lead_id });

            if (!lead) {
                return {
                    success: false,
                    message: 'Lead not found'
                };
            }

            // TODO: Integrate with email/WhatsApp service to send brochure
            // For now, just mark it as sent in the database
            const updateData = {
                'ai_call_metadata.brochure_sent': true,
                'ai_call_metadata.conversation_stage': 'consent',
                updated_at: new Date()
            };

            await updateDocument(ScellcareLead, { id: lead_id }, updateData);

            logger.info(`Successfully marked brochure sent for lead_id: ${lead_id}`);

            // TODO: Trigger actual brochure sending
            // await emailService.sendBrochure(lead.email);
            // await whatsappService.sendBrochure(lead.mobile_number);

            return {
                success: true,
                message: 'Brochure will be sent shortly via email and WhatsApp.'
            };

        } catch (error: any) {
            logger.error(`Error sending brochure: ${error.message}`);
            return {
                success: false,
                message: `Failed to send brochure: ${error.message}`
            };
        }
    }

    /**
     * Assign lead to human telecaller
     */
    async assignToHumanTelecaller(params: LeadToolParams): Promise<{ success: boolean; message: string }> {
        try {
            const { lead_id } = params;

            logger.info(`Assigning to human telecaller for lead_id: ${lead_id}`);

            const updateData = {
                calling_mode: 'human',
                call_outcome: 'interested',
                'ai_qualification_data.interest_level': 'highly-interested',
                'ai_call_metadata.interested': true,
                'ai_call_metadata.assigned_to_human': true,
                'ai_call_metadata.conversation_stage': 'completed',
                'ai_call_metadata.call_ended_at': new Date(),
                ai_call_status: 'completed',
                tele_calling_required: 'yes',
                updated_at: new Date()
            };

            await updateDocument(ScellcareLead, { id: lead_id }, updateData);

            logger.info(`Successfully assigned to human telecaller for lead_id: ${lead_id}`);

            // TODO: Trigger notification to human telecaller queue
            // await notificationService.notifyTelecallerQueue(lead_id);

            return {
                success: true,
                message: 'Lead assigned to human telecaller. They will be contacted soon. Please end the call politely.'
            };

        } catch (error: any) {
            logger.error(`Error assigning to human telecaller: ${error.message}`);
            return {
                success: false,
                message: `Failed to assign to human telecaller: ${error.message}`
            };
        }
    }

    /**
     * Get lead information for AI context
     */
    async getLeadInfo(leadId: number): Promise<any> {
        try {
            const lead = await getOne(ScellcareLead, { id: leadId });
            return lead;
        } catch (error: any) {
            logger.error(`Error getting lead info: ${error.message}`);
            return null;
        }
    }

    /**
     * Update AI call metadata (conversation stage, transcript, etc.)
     */
    async updateCallMetadata(leadId: number, metadata: any): Promise<void> {
        try {
            const updateData: any = {};

            Object.keys(metadata).forEach(key => {
                updateData[`ai_call_metadata.${key}`] = metadata[key];
            });

            updateData.updated_at = new Date();

            await updateDocument(ScellcareLead, { id: leadId }, updateData);

            logger.info(`Updated call metadata for lead_id: ${leadId}`);

        } catch (error: any) {
            logger.error(`Error updating call metadata: ${error.message}`);
        }
    }

    /**
     * Add message to conversation transcript
     */
    async addTranscriptMessage(leadId: number, role: 'ai' | 'human', message: string): Promise<void> {
        try {
            const lead: any = await getOne(ScellcareLead, { id: leadId });

            if (!lead) {
                logger.warn(`Lead not found for transcript update: ${leadId}`);
                return;
            }

            const transcript = lead.ai_call_metadata?.transcript || [];
            transcript.push({
                role,
                message,
                timestamp: new Date()
            });

            await updateDocument(ScellcareLead, { id: leadId }, {
                'ai_call_metadata.transcript': transcript,
                updated_at: new Date()
            });

        } catch (error: any) {
            logger.error(`Error adding transcript message: ${error.message}`);
        }
    }
}

export default AITelecallingService;

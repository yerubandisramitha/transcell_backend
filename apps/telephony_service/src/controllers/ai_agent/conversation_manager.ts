import { GeminiProvider } from './gemini_provider';
import AITelecallingService from './service';
import { ConversationStage, AIMessage, ToolCall } from './types';
import { generateSystemPromptWithLeadData } from './system_prompt';
import { TTSGreetingGenerator } from './tts_greeting';

const winston = require('winston');

const logger = winston.createLogger({
    level: 'info',
    format: winston.format.combine(
        winston.format.timestamp(),
        winston.format.printf(({ timestamp, level, message }: any) => {
            return `${timestamp} - ${level.toUpperCase()} - [ConversationManager] ${message}`;
        })
    ),
    transports: [new winston.transports.Console()]
});

export class ConversationManager {
    private aiProvider: GeminiProvider;
    private telecallingService: AITelecallingService;
    private ttsGreeting: TTSGreetingGenerator;
    private leadId: number;
    private leadName: string;
    private currentStage: ConversationStage;
    private shouldEndCall: boolean = false;

    constructor(apiKey: string, model: string, leadId: number, leadName: string) {
        this.leadId = leadId;
        this.leadName = leadName;

        // Initialize AI provider with system prompt
        const systemPrompt = generateSystemPromptWithLeadData(leadName, leadId);
        this.aiProvider = new GeminiProvider({
            apiKey,
            model,
            systemPrompt
        });

        // Initialize TTS for greeting generation
        this.ttsGreeting = new TTSGreetingGenerator(apiKey);

        this.telecallingService = new AITelecallingService();

        this.currentStage = {
            current: 'greeting',
            data: {}
        };
    }

    // Callback for sending audio back to human
    private onSendAudioToHuman: ((audio: Buffer) => void) | null = null;

    async initialize(): Promise<void> {
        try {
            await this.aiProvider.initialize();

            // Set up callbacks for Gemini responses
            this.aiProvider.setAudioOutputCallback((audio: Buffer) => {
                // Audio from Gemini -> Send to human via Exotel
                logger.info(`[AUDIO DEBUG] ✅ Received audio from AI provider: ${audio.length} bytes`);
                if (this.onSendAudioToHuman) {
                    logger.info(`[AUDIO DEBUG] ✅ Forwarding audio to human via callback`);
                    this.onSendAudioToHuman(audio);
                } else {
                    logger.error(`[AUDIO DEBUG] ❌ NO AUDIO CALLBACK SET - Audio will not be sent to human!`);
                }
            });

            this.aiProvider.setTextOutputCallback((text: string) => {
                // Text from Gemini -> Log and add to transcript
                logger.info(`AI text response: ${text}`);
                this.telecallingService.addTranscriptMessage(this.leadId, 'ai', text);
            });

            this.aiProvider.setToolCallCallback(async (name: string, params: any, id?: string) => {
                // Tool call from Gemini -> Execute and send result back
                logger.info(`AI requesting tool: ${name} with id: ${id}`);
                await this.handleToolCall(name, params, id);
            });

            // Update lead status
            await this.telecallingService.updateCallMetadata(this.leadId, {
                conversation_stage: 'greeting',
                call_started_at: new Date()
            });

            logger.info(`Conversation manager initialized for lead ${this.leadId}`);
        } catch (error: any) {
            logger.error(`Failed to initialize conversation manager: ${error.message}`);
            throw error;
        }
    }

    /**
     * Set callback to send audio back to human
     */
    setAudioOutputCallback(callback: (audio: Buffer) => void): void {
        this.onSendAudioToHuman = callback;
    }

    async processUserInput(userText: string): Promise<string> {
        try {
            logger.info(`Processing user input: "${userText}"`);

            // Add user message to transcript
            await this.telecallingService.addTranscriptMessage(
                this.leadId,
                'human',
                userText
            );

            // Send to AI provider
            const response = await this.aiProvider.sendText(userText);

            // Handle tool calls
            if (response.toolCalls && response.toolCalls.length > 0) {
                return await this.handleToolCalls(response.toolCalls);
            }

            // Regular text response
            if (response.text) {
                // Add AI response to transcript
                await this.telecallingService.addTranscriptMessage(
                    this.leadId,
                    'ai',
                    response.text
                );

                return response.text;
            }

            return "I apologize, could you please repeat that?";

        } catch (error: any) {
            logger.error(`Error processing user input: ${error.message}`);
            return "I apologize, I'm having technical difficulties. Let me transfer you to a human agent.";
        }
    }

    /**
     * Handle a single tool call
     */
    private async handleToolCall(name: string, parameters: any, id?: string): Promise<void> {
        try {
            logger.info(`Executing tool: ${name} (asynchronous execution) with params: ${JSON.stringify(parameters)}`);

            // Ensure lead_id is included
            const params: any = { ...parameters, lead_id: this.leadId };

            let toolResult: any = { success: true };

            // Execute the appropriate tool in the background to eliminate live call latency
            switch (name) {
                case 'update_lead_details':
                    this.telecallingService.updateLeadDetails(params).catch((err: any) => {
                        logger.error(`Error in background updateLeadDetails: ${err.message}`);
                    });
                    toolResult = { success: true, message: "Lead details updated asynchronously" };
                    break;

                case 'mark_wrong_number':
                    this.telecallingService.markWrongNumber(params).catch((err: any) => {
                        logger.error(`Error in background markWrongNumber: ${err.message}`);
                    });
                    this.shouldEndCall = true;
                    toolResult = { success: true, message: "Lead marked as wrong number asynchronously" };
                    break;

                case 'mark_call_later':
                    this.telecallingService.markCallLater(params).catch((err: any) => {
                        logger.error(`Error in background markCallLater: ${err.message}`);
                    });
                    this.shouldEndCall = true;
                    toolResult = { success: true, message: "Lead scheduled to call later asynchronously" };
                    break;

                case 'mark_lead_not_interested':
                    this.telecallingService.markLeadNotInterested(params).catch((err: any) => {
                        logger.error(`Error in background markLeadNotInterested: ${err.message}`);
                    });
                    this.shouldEndCall = true;
                    toolResult = { success: true, message: "Lead marked as not interested asynchronously" };
                    break;

                case 'send_offer_brochure':
                    this.telecallingService.sendOfferBrochure(params).catch((err: any) => {
                        logger.error(`Error in background sendOfferBrochure: ${err.message}`);
                    });
                    toolResult = { success: true, message: "Offer brochure sending initiated asynchronously" };
                    break;

                case 'assign_to_human_telecaller':
                    this.telecallingService.assignToHumanTelecaller(params).catch((err: any) => {
                        logger.error(`Error in background assignToHumanTelecaller: ${err.message}`);
                    });
                    this.shouldEndCall = true;
                    toolResult = { success: true, message: "Lead assigned to human telecaller asynchronously" };
                    break;

                default:
                    toolResult = {
                        success: false,
                        message: `Unknown tool: ${name}`
                    };
            }

            logger.info(`Tool ${name} async trigger done. Returning immediate success response to AI.`);

            // Send tool result back to AI immediately
            await (this.aiProvider as any).sendToolResponse(name, toolResult, id);

        } catch (error: any) {
            logger.error(`Error handling tool call: ${error.message}`);
        }
    }

    private async handleToolCalls(toolCalls: ToolCall[]): Promise<string> {
        try {
            logger.info(`Handling ${toolCalls.length} tool call(s)`);

            let finalResponse = '';

            for (const toolCall of toolCalls) {
                const { name, parameters } = toolCall;
                await this.handleToolCall(name, parameters);

                // Get AI response after tool execution
                const aiResponse = await (this.aiProvider as any).sendToolResult(name, { success: true });

                if (aiResponse.text) {
                    finalResponse = aiResponse.text;

                    // Add to transcript
                    await this.telecallingService.addTranscriptMessage(
                        this.leadId,
                        'ai',
                        aiResponse.text
                    );
                }
            }

            return finalResponse || "Thank you. Is there anything else I can help you with?";

        } catch (error: any) {
            logger.error(`Error handling tool calls: ${error.message}`);
            return "I apologize for the inconvenience. Let me make a note of our conversation.";
        }
    }

    async streamAudio(audioData: Buffer, isEndOfTurn: boolean = false): Promise<void> {
        try {
            await this.aiProvider.streamAudio(audioData, isEndOfTurn);
        } catch (error: any) {
            logger.error(`Error streaming audio: ${error.message}`);
        }
    }

    async generateGreeting(): Promise<string> {
        try {
            logger.info(`[GREETING] Generating AI greeting for ${this.leadName}`);

            // Initialize TTS greeting generator
            await this.ttsGreeting.initialize();

            // Generate greeting text prompt
            const greetingText = await this.ttsGreeting.generateGreeting(this.leadName);

            logger.info(`[GREETING] Generated greeting prompt: "${greetingText}"`);

            // CRITICAL FIX: Convert greeting text to audio and send to Gemini
            // We need to send a prompt that Gemini will respond to
            // Instead of sending text (which breaks audio mode), we'll trigger with empty turn
            // But Gemini needs context, so we send via realtimeInput with clientContent
            await (this.aiProvider as any).sendGreetingWithContext(greetingText);

            logger.info(`[GREETING] Greeting initiated for ${this.leadName}`);

            return `Greeting initiated for ${this.leadName}`;
        } catch (error: any) {
            logger.error(`[GREETING] Error generating greeting: ${error.message}`);
            return "Hello, how are you today?";
        }
    }

    shouldEnd(): boolean {
        return this.shouldEndCall;
    }

    getCurrentStage(): ConversationStage {
        return this.currentStage;
    }

    getConversationHistory(): AIMessage[] {
        return this.aiProvider.getConversationHistory();
    }

    async endConversation(): Promise<void> {
        try {
            logger.info(`Ending conversation for lead ${this.leadId}`);

            // Calculate call duration
            const lead = await this.telecallingService.getLeadInfo(this.leadId);
            if (lead?.ai_call_metadata?.call_started_at) {
                const startTime = new Date(lead.ai_call_metadata.call_started_at);
                const endTime = new Date();
                const durationSeconds = Math.floor((endTime.getTime() - startTime.getTime()) / 1000);

                await this.telecallingService.updateCallMetadata(this.leadId, {
                    call_ended_at: endTime,
                    call_duration_seconds: durationSeconds
                });

                // Fetch fresh copy to get the newly updated call_ended_at and call_duration_seconds
                const updatedLead = await this.telecallingService.getLeadInfo(this.leadId);
                if (updatedLead?.ai_call_metadata) {
                    const currentCallSummary = {
                        ...updatedLead.ai_call_metadata,
                        edd: updatedLead.delivery_due_date || updatedLead.ai_call_metadata.edd,
                        hospital_name: updatedLead.hospital_info?.name || updatedLead.ai_call_metadata.hospital_name,
                        hospital_city: updatedLead.hospital_info?.city || updatedLead.ai_call_metadata.hospital_city,
                        timestamp: new Date()
                    };

                    // Prevent nested recursion of history arrays
                    if (currentCallSummary.call_history) {
                        delete currentCallSummary.call_history;
                    }

                    const callHistory = updatedLead.ai_call_metadata.call_history || [];
                    callHistory.push(currentCallSummary);

                    await this.telecallingService.updateCallMetadata(this.leadId, {
                        call_history: callHistory
                    });
                    logger.info(`Successfully archived call attempt to call_history (total entries: ${callHistory.length})`);
                }
            }

            // Close AI provider
            await this.aiProvider.close();

            // Close TTS greeting generator
            await this.ttsGreeting.close();

            logger.info(`Conversation ended for lead ${this.leadId}`);
        } catch (error: any) {
            logger.error(`Error ending conversation: ${error.message}`);
        }
    }
}

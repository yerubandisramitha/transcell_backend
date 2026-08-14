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

    // PHASE 2: In-memory storage for zero-latency active calls
    private inMemoryTranscript: Array<{role: 'ai' | 'human', message: string, timestamp: Date}> = [];
    private inMemoryMetadata: Record<string, any> = {};
    private pendingDatabaseWrites: Array<() => Promise<void>> = [];
    private periodicFlushInterval: NodeJS.Timeout | null = null;
    private flushInProgress: boolean = false;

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
                // Text from Gemini -> Log and add to transcript (IN-MEMORY)
                logger.info(`AI text response: ${text}`);
                this.addTranscriptMessageToMemory('ai', text);
            });

            this.aiProvider.setToolCallCallback(async (name: string, params: any, id?: string) => {
                // Tool call from Gemini -> Execute and send result back
                logger.info(`AI requesting tool: ${name} with id: ${id}`);
                await this.handleToolCall(name, params, id);
            });

            // Update lead status (initial setup only - not every message)
            await this.telecallingService.updateCallMetadata(this.leadId, {
                conversation_stage: 'greeting',
                call_started_at: new Date(),
                ai_call_status: 'in-progress'
            });

            // PHASE 2: Start periodic flush timer (every 15 seconds as backup)
            this.periodicFlushInterval = setInterval(() => {
                this.flushToDatabase(false); // Don't clear memory, just backup
            }, 15000); // 15 seconds

            logger.info(`Conversation manager initialized for lead ${this.leadId} with periodic flush enabled`);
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

            // Add user message to transcript (IN-MEMORY)
            this.addTranscriptMessageToMemory('human', userText);

            // Send to AI provider
            const response = await this.aiProvider.sendText(userText);

            // Handle tool calls
            if (response.toolCalls && response.toolCalls.length > 0) {
                return await this.handleToolCalls(response.toolCalls);
            }

            // Regular text response
            if (response.text) {
                // Add AI response to transcript (IN-MEMORY)
                this.addTranscriptMessageToMemory('ai', response.text);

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

            // Execute the appropriate tool - store in memory immediately, queue DB write
            switch (name) {
                case 'update_lead_details':
                    // Store in memory IMMEDIATELY
                    if (params.delivery_due_date) {
                        this.inMemoryMetadata.delivery_due_date = params.delivery_due_date;
                        this.inMemoryMetadata.edd = params.delivery_due_date;
                    }
                    if (params.hospital_name) {
                        this.inMemoryMetadata.hospital_name = params.hospital_name;
                    }
                    if (params.hospital_city) {
                        this.inMemoryMetadata.hospital_city = params.hospital_city;
                    }
                    this.inMemoryMetadata.conversation_stage = 'qualification';

                    // Queue database write (non-blocking)
                    this.pendingDatabaseWrites.push(async () => {
                        await this.telecallingService.updateLeadDetails(params);
                    });

                    // Echo back stored data to help AI remember (better than generic success)
                    toolResult = {
                        success: true,
                        message: "Details saved",
                        stored: {
                            delivery_due_date: params.delivery_due_date || null,
                            hospital_name: params.hospital_name || null,
                            hospital_city: params.hospital_city || null
                        }
                    };
                    break;

                case 'mark_wrong_number':
                    // Store in memory IMMEDIATELY
                    this.inMemoryMetadata.wrong_number = true;
                    this.inMemoryMetadata.conversation_stage = 'completed';
                    this.inMemoryMetadata.call_ended_at = new Date();
                    this.shouldEndCall = true;

                    // Queue database write
                    this.pendingDatabaseWrites.push(async () => {
                        await this.telecallingService.markWrongNumber(params);
                    });

                    toolResult = { success: true, message: "Marked as wrong number" };
                    break;

                case 'mark_call_later':
                    // Store in memory IMMEDIATELY
                    this.inMemoryMetadata.call_later_requested = true;
                    this.inMemoryMetadata.follow_up_date = params.follow_up_date;
                    this.inMemoryMetadata.follow_up_reason = params.reason;
                    this.inMemoryMetadata.conversation_stage = 'completed';
                    this.inMemoryMetadata.call_ended_at = new Date();
                    this.shouldEndCall = true;

                    // Queue database write
                    this.pendingDatabaseWrites.push(async () => {
                        await this.telecallingService.markCallLater(params);
                    });

                    toolResult = {
                        success: true,
                        message: "Follow-up scheduled",
                        scheduled: {
                            follow_up_date: params.follow_up_date,
                            reason: params.reason
                        }
                    };
                    break;

                case 'mark_lead_not_interested':
                    // Store in memory IMMEDIATELY
                    this.inMemoryMetadata.interested = false;
                    this.inMemoryMetadata.not_interested_reason = params.reason;
                    this.inMemoryMetadata.conversation_stage = 'completed';
                    this.inMemoryMetadata.call_ended_at = new Date();
                    this.shouldEndCall = true;

                    // Queue database write
                    this.pendingDatabaseWrites.push(async () => {
                        await this.telecallingService.markLeadNotInterested(params);
                    });

                    toolResult = {
                        success: true,
                        message: "Marked as not interested",
                        reason: params.reason || "Customer declined"
                    };
                    break;

                case 'send_offer_brochure':
                    // Store in memory IMMEDIATELY
                    this.inMemoryMetadata.brochure_sent = true;
                    this.inMemoryMetadata.conversation_stage = 'consent';

                    // Queue database write
                    this.pendingDatabaseWrites.push(async () => {
                        await this.telecallingService.sendOfferBrochure(params);
                    });

                    toolResult = { success: true, message: "Brochure will be sent shortly" };
                    break;

                case 'assign_to_human_telecaller':
                    // Store in memory IMMEDIATELY
                    this.inMemoryMetadata.assigned_to_human = true;
                    this.inMemoryMetadata.interested = true;
                    this.inMemoryMetadata.conversation_stage = 'completed';
                    this.inMemoryMetadata.call_ended_at = new Date();
                    this.shouldEndCall = true;

                    // Queue database write
                    this.pendingDatabaseWrites.push(async () => {
                        await this.telecallingService.assignToHumanTelecaller(params);
                    });

                    toolResult = { success: true, message: "Assigned to human telecaller" };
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

                    // Add to transcript (IN-MEMORY)
                    this.addTranscriptMessageToMemory('ai', aiResponse.text);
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

    /**
     * Add transcript message to in-memory storage (ZERO latency)
     */
    private addTranscriptMessageToMemory(role: 'ai' | 'human', message: string): void {
        try {
            const transcriptEntry = {
                role,
                message,
                timestamp: new Date()
            };

            this.inMemoryTranscript.push(transcriptEntry);

            logger.info(`✅ [IN-MEMORY] ${role} message added (${this.inMemoryTranscript.length} total): "${message.substring(0, 50)}..."`);

        } catch (error: any) {
            logger.error(`Error adding message to memory: ${error.message}`);
        }
    }

    /**
     * Flush in-memory data to database (periodic backup or final save)
     * @param clearMemory - If true, clears memory after flush (used at call end)
     */
    private async flushToDatabase(clearMemory: boolean = false): Promise<void> {
        // Prevent concurrent flushes
        if (this.flushInProgress) {
            logger.info(`⏭️  Flush already in progress, skipping...`);
            return;
        }

        this.flushInProgress = true;

        try {
            const transcriptLength = this.inMemoryTranscript.length;
            const metadataKeys = Object.keys(this.inMemoryMetadata).length;
            const pendingWrites = this.pendingDatabaseWrites.length;

            if (transcriptLength === 0 && metadataKeys === 0 && pendingWrites === 0) {
                logger.info(`ℹ️  No data to flush`);
                this.flushInProgress = false;
                return;
            }

            logger.info(`🔄 [FLUSH] Starting database flush: ${transcriptLength} messages, ${metadataKeys} metadata fields, ${pendingWrites} pending writes`);

            // 1. Execute all pending database writes (tool actions)
            if (pendingWrites > 0) {
                logger.info(`📝 Executing ${pendingWrites} pending database writes...`);
                await Promise.all(
                    this.pendingDatabaseWrites.map(fn => fn().catch(e =>
                        logger.error(`Background DB write failed: ${e.message}`)
                    ))
                );
                if (clearMemory) {
                    this.pendingDatabaseWrites = [];
                }
            }

            // 2. Flush transcript and metadata
            if (transcriptLength > 0 || metadataKeys > 0) {
                const updateData: any = {
                    last_flushed_at: new Date()
                };

                if (transcriptLength > 0) {
                    updateData['ai_call_metadata.transcript'] = this.inMemoryTranscript;
                }

                // Merge in-memory metadata
                Object.keys(this.inMemoryMetadata).forEach(key => {
                    updateData[`ai_call_metadata.${key}`] = this.inMemoryMetadata[key];
                });

                await this.telecallingService.updateCallMetadata(this.leadId, updateData);
                logger.info(`✅ [FLUSH] Successfully flushed ${transcriptLength} messages and ${metadataKeys} metadata fields`);
            }

            // Clear memory if requested (final flush)
            if (clearMemory) {
                this.inMemoryTranscript = [];
                this.inMemoryMetadata = {};
                logger.info(`🧹 Memory cleared after final flush`);
            }

        } catch (error: any) {
            logger.error(`❌ [FLUSH] Error flushing to database: ${error.message}`);
            // Don't clear memory on error - data preserved for next flush attempt
        } finally {
            this.flushInProgress = false;
        }
    }

    async endConversation(): Promise<void> {
        try {
            logger.info(`🏁 Ending conversation for lead ${this.leadId}`);

            // STEP 1: Stop periodic flush timer
            if (this.periodicFlushInterval) {
                clearInterval(this.periodicFlushInterval);
                this.periodicFlushInterval = null;
                logger.info(`⏹️  Stopped periodic flush timer`);
            }

            // STEP 2: Close AI providers first (stop generating new content)
            logger.info(`🔌 Closing AI providers...`);
            await this.aiProvider.close();
            await this.ttsGreeting.close();

            // STEP 3: Get call metadata before final flush
            const lead = await this.telecallingService.getLeadInfo(this.leadId);
            let startTime: Date | null = null;
            let endTime = new Date();
            let durationSeconds = 0;

            if (lead?.ai_call_metadata?.call_started_at) {
                startTime = new Date(lead.ai_call_metadata.call_started_at);
                durationSeconds = Math.floor((endTime.getTime() - startTime.getTime()) / 1000);

                // Store duration in memory for final flush
                this.inMemoryMetadata.call_ended_at = endTime;
                this.inMemoryMetadata.call_duration_seconds = durationSeconds;
                this.inMemoryMetadata.ai_call_status = 'completed';
            }

            // STEP 4: Final flush - write all in-memory data to database
            logger.info(`💾 Performing FINAL flush of all in-memory data...`);
            await this.flushToDatabase(true); // clearMemory = true

            // STEP 5: Archive call to history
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
                logger.info(`📚 Archived call to history (total: ${callHistory.length} entries)`);
            }

            logger.info(`✅ Conversation ended for lead ${this.leadId} | Duration: ${durationSeconds}s | Transcript: ${this.inMemoryTranscript.length} messages`);
        } catch (error: any) {
            logger.error(`❌ Error ending conversation: ${error.message}`);

            // Emergency flush attempt if error occurred
            try {
                logger.warn(`⚠️  Attempting emergency data flush...`);
                await this.flushToDatabase(true);
            } catch (flushError: any) {
                logger.error(`❌ Emergency flush failed: ${flushError.message}`);
            }
        }
    }
}

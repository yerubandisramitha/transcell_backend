import { GoogleGenerativeAI } from '@google/generative-ai';
// import { AIProvider, AIProviderConfig, AIProviderResponse, AIMessage } from './types';
import { AIProvider, AIProviderConfig, AIProviderResponse } from './types';
import { getGeminiTools } from './tools';
import WebSocket from 'ws';

const winston = require('winston');

const logger = winston.createLogger({
    level: 'info',
    format: winston.format.combine(
        winston.format.timestamp(),
        winston.format.printf(({ timestamp, level, message }: any) => {
            return `${timestamp} - ${level.toUpperCase()} - [GeminiProvider] ${message}`;
        })
    ),
    transports: [new winston.transports.Console()]
});

// Gemini Live API constants
const GEMINI_LIVE_WS_URL = 'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent';
// const GEMINI_SAMPLE_RATE = 16000; // Gemini expects 16kHz audio

export class GeminiProvider extends AIProvider {
    private genAI: any;
    private model: any;
    private chat: any;
    private isInitialized: boolean = false;

    // WebSocket for Gemini Live API
    private liveWebSocket: WebSocket | null = null;
    // private audioQueue: Buffer[] = [];
    // private processingAudio: boolean = false;
    private setupId: string | null = null;

    // Audio output callback
    private onAudioOutput: ((audio: Buffer) => void) | null = null;
    private onTextOutput: ((text: string) => void) | null = null;
    private onToolCall: ((name: string, params: any, id?: string) => void) | null = null;
    private onTurnComplete: (() => void) | null = null;
    private onInterrupted: (() => void) | null = null;

    constructor(config: AIProviderConfig) {
        super(config);
        this.genAI = new GoogleGenerativeAI(config.apiKey);
    }

    async initialize(): Promise<void> {
        try {
            logger.info(`Initializing Gemini Live provider with model: ${this.config.model}`);

            // Initialize Gemini Live WebSocket
            await this.initializeLiveWebSocket();

            this.isInitialized = true;
            logger.info('Gemini Live provider initialized successfully');
        } catch (error: any) {
            logger.error(`Failed to initialize Gemini provider: ${error.message}`);
            throw error;
        }
    }

    private async initializeLiveWebSocket(): Promise<void> {
        return new Promise((resolve, reject) => {
            try {
                const wsUrl = `${GEMINI_LIVE_WS_URL}?key=${this.config.apiKey}`;

                logger.info(`Connecting to Gemini Live WebSocket... URL: ${GEMINI_LIVE_WS_URL}`);
                logger.info(`Using API Key: ${this.config.apiKey.substring(0, 10)}...`);
                logger.info(`Using Model: ${this.config.model}`);
                this.liveWebSocket = new WebSocket(wsUrl);

                this.liveWebSocket.on('open', () => {
                    logger.info('✅ Gemini Live WebSocket CONNECTED successfully');

                    // Send setup message with proper audio configuration
                    const setupMessage: any = {
                        setup: {
                            model: this.config.model,
                            generationConfig: {
                                temperature: 0.9,  // Higher temp for more natural speech
                                maxOutputTokens: 280,  // 280 tokens = ~35-45 words = balanced speed/completeness
                                responseModalities: ['AUDIO'],  // Audio-only responses
                                speechConfig: {
                                    voiceConfig: {
                                        prebuiltVoiceConfig: {
                                            voiceName: 'Kore'  // Female voice (alternatives: Charon, Aoede, Fenrir, Puck)
                                        }
                                    }
                                }
                            },
                            systemInstruction: {
                                parts: [{
                                    text: this.config.systemPrompt +
                                          "\n\n## AUDIO RESPONSE GUIDELINES - SPEED IS CRITICAL" +
                                          "\n- PRIORITY: Respond FAST - keep ALL responses under 25 words (2-3 sentences MAX)" +
                                          "\n- ALWAYS complete your sentence - no mid-word cutoffs" +
                                          "\n- Ask ONE question, then STOP immediately" +
                                          "\n- Be direct and concise - no lengthy explanations" +
                                          "\n- Example good response: 'What's your delivery date?' (4 words)" +
                                          "\n- Example bad response: Long paragraph explaining everything (too slow)"
                                }]
                            },
                            tools: getGeminiTools(),
                            realtimeInputConfig: {
                                automaticActivityDetection: {
                                    disabled: false
                                }
                            }
                        }
                    };

                    logger.info(`📤 Sending setup message: ${JSON.stringify(setupMessage).substring(0, 500)}...`);
                    this.liveWebSocket!.send(JSON.stringify(setupMessage));
                    logger.info('Sent setup message to Gemini Live');
                });

                this.liveWebSocket.on('message', (data: Buffer) => {
                    try {
                        this.handleLiveMessage(data);
                    } catch (error: any) {
                        logger.error(`Error in message handler: ${error.message}`);
                        logger.error(`Stack: ${error.stack}`);
                    }
                });

                this.liveWebSocket.on('error', (error:any) => {
                    logger.error(`Gemini Live WebSocket error: ${error.message}`);
                    reject(error);
                });

                this.liveWebSocket.on('close', (code: number, reason: Buffer) => {
                    logger.warn(`Gemini Live WebSocket closed: code=${code}, reason=${reason.toString()}`);
                    this.liveWebSocket = null;
                });

                // Wait for setup confirmation
                const setupHandler = (data: Buffer) => {
                    try {
                        const message = JSON.parse(data.toString());
                        logger.info(`📩 Received message from Gemini: ${JSON.stringify(message).substring(0, 500)}`);

                        if (message.setupComplete) {
                            this.setupId = message.setupComplete.setup_id;
                            logger.info(`✅✅✅ Gemini Live setup COMPLETE: ${this.setupId} ✅✅✅`);
                            this.liveWebSocket!.off('message', setupHandler);
                            resolve();
                        } else if (message.error) {
                            logger.error(`❌❌❌ Gemini setup ERROR: ${JSON.stringify(message.error)} ❌❌❌`);
                            reject(new Error(`Gemini error: ${JSON.stringify(message.error)}`));
                        } else {
                            logger.warn(`⚠️ Unexpected setup response: ${JSON.stringify(message).substring(0, 200)}`);
                        }
                    } catch (e: any) {
                        logger.warn(`Failed to parse message: ${e.message}`);
                    }
                };

                this.liveWebSocket.on('message', setupHandler);

                // Timeout after 10 seconds
                setTimeout(() => {
                    if (!this.setupId) {
                        reject(new Error('Gemini Live setup timeout'));
                    }
                }, 10000);

            } catch (error: any) {
                logger.error(`Failed to initialize Gemini Live WebSocket: ${error.message}`);
                reject(error);
            }
        });
    }

    private handleLiveMessage(data: Buffer): void {
        try {
            const message = JSON.parse(data.toString());

            // Log full message for debugging (increased to 500 chars)
            const messageStr = JSON.stringify(message);
            if (messageStr.length > 500) {
                logger.info(`[GEMINI MSG] 📨 ${messageStr.substring(0, 500)}...`);
            } else {
                logger.info(`[GEMINI MSG] 📨 ${messageStr}`);
            }

            // Check for errors FIRST
            if (message.error) {
                logger.error(`[GEMINI ERROR] ❌ ${JSON.stringify(message.error, null, 2)}`);
                logger.error(`[GEMINI ERROR] Error code: ${message.error.code}, Message: ${message.error.message}`);
                return;
            }

            // Handle tool call (function calls) from Gemini Live
            if (message.toolCall) {
                const functionCalls = message.toolCall.functionCalls || [];
                logger.info(`[GEMINI MSG] 🔧 Received toolCall with ${functionCalls.length} function call(s)`);

                for (const fc of functionCalls) {
                    const { name, args, id } = fc;
                    logger.info(`[GEMINI MSG] 🔧 Function call: ${name} with id: ${id} and args: ${JSON.stringify(args)}`);

                    if (this.onToolCall) {
                        this.onToolCall(name, args, id);
                    } else {
                        logger.error(`[GEMINI MSG] ❌ No tool call callback registered!`);
                    }
                }
            }

            // Handle server content (audio/text responses)
            if (message.serverContent) {
                const content = message.serverContent;
                logger.info(`[GEMINI MSG] 📨 Server content received, has modelTurn: ${!!content.modelTurn}, has turnComplete: ${!!content.turnComplete}, has interrupted: ${!!content.interrupted}`);

                if (content.outputTranscription?.text) {
                    const transcript = content.outputTranscription.text;
                    logger.info(`[GEMINI TRANSCRIPT] ${transcript}`);
                    if (this.onTextOutput) {
                        this.onTextOutput(transcript);
                    }
                    this.addMessage({
                        role: 'ai',
                        content: transcript,
                        timestamp: new Date()
                    });
                }

                // Handle model turn (includes audio/text)
                if (content.modelTurn) {
                    const parts = content.modelTurn.parts || [];
                    logger.info(`[GEMINI MSG] 🎵 Model turn with ${parts.length} parts`);

                    for (const part of parts) {
                        // Audio output from Gemini
                        if (part.inlineData) {
                            logger.info(`[AUDIO DEBUG] 📦 Received inlineData with mimeType: ${part.inlineData.mimeType}`);

                            if (part.inlineData.mimeType.startsWith('audio/pcm')) {
                                const audioData = Buffer.from(part.inlineData.data, 'base64');
                                logger.info(`[AUDIO DEBUG] 🎤 Received audio from Gemini: ${audioData.length} bytes`);

                                if (this.onAudioOutput) {
                                    logger.info(`[AUDIO DEBUG] 🎤 Invoking audio output callback`);
                                    this.onAudioOutput(audioData);
                                } else {
                                    logger.error(`[AUDIO DEBUG] ❌ No audio output callback registered!`);
                                }
                            }
                        }

                        // Text output from Gemini
                        if (part.text) {
                            logger.info(`Gemini text response: ${part.text}`);

                            if (this.onTextOutput) {
                                this.onTextOutput(part.text);
                            }

                            // Add to conversation history
                            this.addMessage({
                                role: 'ai',
                                content: part.text,
                                timestamp: new Date()
                            });
                        }

                        // Function call from Gemini
                        if (part.functionCall) {
                            const { name, args, id } = part.functionCall;
                            logger.info(`Gemini function call: ${name} with id: ${id} and args: ${JSON.stringify(args)}`);
 
                            if (this.onToolCall) {
                                this.onToolCall(name, args, id);
                            }
                        }
                    }
                }

                // Handle turn complete
                if (content.turnComplete) {
                    logger.info('[GEMINI MSG] ✅ Gemini turn complete - ready for next user input');

                    // Notify that AI has finished its turn
                    if (this.onTurnComplete) {
                        this.onTurnComplete();
                    } else {
                        logger.warn('[GEMINI MSG] ⚠️ Turn complete but no callback registered!');
                    }
                }

                // Handle interruption
                if (content.interrupted) {
                    logger.warn('[GEMINI MSG] ⚠️ Gemini was interrupted');
                    if (this.onInterrupted) {
                        this.onInterrupted();
                    }
                }
            }

            // Handle tool call responses
            if (message.toolCallCancellation) {
                logger.warn('Tool call cancelled by Gemini');
            }

            // Handle errors from Gemini
            if (message.error) {
                logger.error(`[GEMINI ERROR] ❌ ${JSON.stringify(message.error)}`);
            }

        } catch (error: any) {
            logger.error(`Error handling Gemini Live message: ${error.message}`);
            logger.error(`Raw message: ${data.toString().substring(0, 500)}`);
        }
    }

    async streamAudio(audioData: Buffer, isEndOfTurn: boolean = false): Promise<void> {
        if (!this.isInitialized || !this.liveWebSocket) {
            logger.warn('Gemini Live not initialized, skipping audio');
            return;
        }

        try {
            // Check WebSocket state first
            if (this.liveWebSocket.readyState !== WebSocket.OPEN) {
                logger.error(`[SEND→GEMINI] ❌ WebSocket not open (state: ${this.liveWebSocket.readyState}), cannot send audio`);
                return;
            }

            // 1. Send audio data if present
            if (audioData.length > 0) {
                const audioMessage: any = {
                    realtimeInput: {
                        mediaChunks: [{
                            mimeType: 'audio/pcm;rate=16000',  // PCM audio at 16kHz (MUST specify rate)
                            data: audioData.toString('base64')
                        }]
                    }
                };
                this.liveWebSocket.send(JSON.stringify(audioMessage));
                logger.info(`[SEND→GEMINI] 🎙️ Audio chunk: ${audioData.length} bytes (16kHz)`);
            }

            // 2. Send end of turn signal as a SEPARATE message if requested
            if (isEndOfTurn) {
                const endMessage = {
                    realtimeInput: {
                        audioStreamEnd: true
                    }
                };
                this.liveWebSocket.send(JSON.stringify(endMessage));
                logger.info('[SEND→GEMINI] 🎯 Sent audioStreamEnd: true');
            }

        } catch (error: any) {
            logger.error(`[SEND→GEMINI] ❌ Error streaming audio: ${error.message}`);
            logger.error(`Stack: ${error.stack}`);
        }
    }

    /**
     * Upsample 8kHz audio to 16kHz using linear interpolation
     */
    // private upsample8kTo16k(audio8k: Buffer): Buffer {
    //     const samples8k = new Int16Array(audio8k.buffer, audio8k.byteOffset, audio8k.length / 2);
    //     const samples16k = new Int16Array(samples8k.length * 2);

    //     for (let i = 0; i < samples8k.length; i++) {
    //         // Original sample
    //         samples16k[i * 2] = samples8k[i];

    //         // Interpolated sample
    //         if (i < samples8k.length - 1) {
    //             samples16k[i * 2 + 1] = Math.round((samples8k[i] + samples8k[i + 1]) / 2);
    //         } else {
    //             samples16k[i * 2 + 1] = samples8k[i];
    //         }
    //     }

    //     return Buffer.from(samples16k.buffer);
    // }

    /**
     * Downsample 16kHz audio to 8kHz for Exotel
     */
    // private downsample16kTo8k(audio16k: Buffer): Buffer {
    //     const samples16k = new Int16Array(audio16k.buffer, audio16k.byteOffset, audio16k.length / 2);
    //     const samples8k = new Int16Array(Math.floor(samples16k.length / 2));

    //     for (let i = 0; i < samples8k.length; i++) {
    //         samples8k[i] = samples16k[i * 2];
    //     }

    //     return Buffer.from(samples8k.buffer);
    // }

    /**
     * Set callback for audio output from Gemini
     */
    setAudioOutputCallback(callback: (audio: Buffer) => void): void {
        this.onAudioOutput = callback;
    }

    /**
     * Set callback for text output from Gemini
     */
    setTextOutputCallback(callback: (text: string) => void): void {
        this.onTextOutput = callback;
    }

    /**
     * Set callback for tool calls from Gemini
     */
    setToolCallCallback(callback: (name: string, params: any, id?: string) => void): void {
        this.onToolCall = callback;
    }

    /**
     * Set callback for when AI completes its turn
     */
    setTurnCompleteCallback(callback: () => void): void {
        this.onTurnComplete = callback;
    }

    /**
     * Set callback for when AI is interrupted by the user
     */
    setInterruptedCallback(callback: () => void): void {
        this.onInterrupted = callback;
    }

    /**
     * Trigger greeting with context
     * Sends greeting context via clientContent, then triggers audio response
     */
    async sendGreetingWithContext(greetingContext: string): Promise<void> {
        if (!this.isInitialized || !this.liveWebSocket) {
            logger.warn('Gemini Live not initialized, skipping greeting');
            return;
        }

        try {
            if (this.liveWebSocket.readyState !== WebSocket.OPEN) {
                logger.error('WebSocket not open, cannot send greeting');
                return;
            }

            logger.info(`Sending greeting context to Gemini: "${greetingContext}"`);

            // Send the greeting context as a user message
            // This will prompt Gemini to respond with the greeting
            const greetingMessage = {
                clientContent: {
                    turns: [{
                        role: 'user',
                        parts: [{
                            text: `[SYSTEM] The customer has answered the call. Please start the conversation immediately by greeting them warmly and confirming their name: "${greetingContext}"`
                        }]
                    }],
                    turnComplete: true
                }
            };

            this.liveWebSocket.send(JSON.stringify(greetingMessage));
            logger.info('✅ Sent greeting context to Gemini - waiting for audio response');

        } catch (error: any) {
            logger.error(`Error sending greeting context: ${error.message}`);
        }
    }

    /**
     * Send a custom system/user prompt to the AI to trigger a speech response
     */
    async sendReprompt(text: string): Promise<void> {
        if (!this.isInitialized || !this.liveWebSocket) {
            logger.warn('Gemini Live not initialized, cannot send reprompt');
            return;
        }

        try {
            if (this.liveWebSocket.readyState !== WebSocket.OPEN) {
                logger.warn('Gemini Live WebSocket not open, cannot send reprompt');
                return;
            }

            const repromptMsg = {
                clientContent: {
                    turns: [{
                        role: 'user',
                        parts: [{
                            text
                        }]
                    }],
                    turnComplete: true
                }
            };
            this.liveWebSocket.send(JSON.stringify(repromptMsg));
            logger.info('✅ Sent reprompt message to Gemini Live');
        } catch (error: any) {
            logger.error(`Error sending reprompt: ${error.message}`);
        }
    }

    /**
     * Trigger greeting by sending empty audio turn (DEPRECATED - doesn't work)
     * System instruction already tells the AI to greet first
     */
    async sendGreetingPrompt(): Promise<void> {
        if (!this.isInitialized || !this.liveWebSocket) {
            logger.warn('Gemini Live not initialized, skipping greeting prompt');
            return;
        }

        try {
            logger.info(`Triggering greeting via empty realtimeInput turn`);

            // CRITICAL FIX: Send empty audio with turn_complete to trigger AI response
            // The system instruction already contains greeting instructions
            // We just need to signal "your turn to speak"
            const triggerMessage = {
                realtimeInput: {
                    mediaChunks: []
                }
            };

            if (this.liveWebSocket.readyState === WebSocket.OPEN) {
                this.liveWebSocket.send(JSON.stringify(triggerMessage));
                logger.info('✅ Sent greeting trigger to Gemini Live (empty turn completion)');
            } else {
                logger.warn('Gemini Live WebSocket not open, cannot trigger greeting');
            }

        } catch (error: any) {
            logger.error(`Error triggering greeting: ${error.message}`);
        }
    }

    /**
     * Send tool response back to Gemini
     */
    async sendToolResponse(functionName: string, result: any, id?: string): Promise<void> {
        if (!this.liveWebSocket || this.liveWebSocket.readyState !== WebSocket.OPEN) {
            logger.warn('Cannot send tool response, WebSocket not open');
            return;
        }
 
        try {
            const responseMessage = {
                toolResponse: {
                    functionResponses: [{
                        name: functionName,
                        response: result,
                        id: id
                    }]
                }
            };
 
            this.liveWebSocket.send(JSON.stringify(responseMessage));
            logger.info(`Sent tool response for ${functionName} with id: ${id}`);
 
        } catch (error: any) {
            logger.error(`Error sending tool response: ${error.message}`);
        }
    }

    async sendText(text: string): Promise<AIProviderResponse> {
        if (!this.isInitialized) {
            throw new Error('Gemini provider not initialized');
        }

        try {
            logger.info(`Sending text to Gemini: ${text.substring(0, 100)}...`);

            // Add user message to history
            this.addMessage({
                role: 'human',
                content: text,
                timestamp: new Date()
            });

            // For text-only fallback, use the regular API
            if (!this.liveWebSocket || this.liveWebSocket.readyState !== WebSocket.OPEN) {
                logger.warn('Live WebSocket not available, using text API fallback');

                if (!this.model) {
                    this.model = this.genAI.getGenerativeModel({
                        model: this.config.model,
                        systemInstruction: this.config.systemPrompt,
                        tools: getGeminiTools(),
                        generationConfig: {
                            temperature: 0.7,
                            maxOutputTokens: 500,
                        }
                    });

                    this.chat = this.model.startChat({ history: [] });
                }

                const result = await this.chat.sendMessage(text);
                const response = result.response;

                const functionCalls = response.functionCalls();
                if (functionCalls && functionCalls.length > 0) {
                    return {
                        text: response.text(),
                        toolCalls: functionCalls.map((fc: any) => ({
                            name: fc.name,
                            parameters: fc.args
                        })),
                        finished: false
                    };
                }

                const responseText = response.text();
                this.addMessage({
                    role: 'ai',
                    content: responseText,
                    timestamp: new Date()
                });

                return {
                    text: responseText,
                    finished: false
                };
            }

            // REMOVED: Don't send text via clientContent in audio mode
            // This breaks the audio-first conversation flow
            logger.warn('⚠️ sendText() called in audio mode - this may break conversation flow. Use audio input instead.');

            return {
                text: '',
                finished: false
            };

        } catch (error: any) {
            logger.error(`Error sending text to Gemini: ${error.message}`);
            throw error;
        }
    }

    async sendToolResult(toolName: string, toolResult: any): Promise<AIProviderResponse> {
        await this.sendToolResponse(toolName, toolResult);

        return {
            text: '',
            finished: false
        };
    }

    async close(): Promise<void> {
        logger.info('Closing Gemini provider');
        this.isInitialized = false;
        this.chat = null;
        this.model = null;

        if (this.liveWebSocket) {
            this.liveWebSocket.close();
            this.liveWebSocket = null;
        }
    }
}

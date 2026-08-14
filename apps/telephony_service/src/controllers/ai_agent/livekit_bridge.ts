/**
 * AI Agent LiveKit Bridge
 * Connects the AI agent (Gemini) to a LiveKit room as a participant
 * Handles bidirectional audio: LiveKit → AI and AI → LiveKit
 */

import { Room, RoomEvent, TrackKind, AudioSource, AudioFrame, LocalAudioTrack, TrackPublishOptions, TrackSource, AudioStream } from '@livekit/rtc-node';
import { AccessToken } from 'livekit-server-sdk';
import { GlobalEnv } from '../../config/env';
import { GeminiProvider } from './gemini_provider';

const winston = require('winston');

const logger = winston.createLogger({
    level: 'info',
    format: winston.format.combine(
        winston.format.timestamp(),
        winston.format.printf(({ timestamp, level, message }: any) => {
            return `${timestamp} - ${level.toUpperCase()} - [AILiveKitBridge] ${message}`;
        })
    ),
    transports: [new winston.transports.Console()]
});

const LIVEKIT_URL = GlobalEnv.LIVEKIT_URL;
const LIVEKIT_API_KEY = GlobalEnv.LIVEKIT_API_KEY;
const LIVEKIT_API_SECRET = GlobalEnv.LIVEKIT_API_SECRET;
const LIVEKIT_SAMPLE_RATE = 48000; // LiveKit uses 48kHz
const LIVEKIT_CHANNELS = 1; // Mono
const MAX_AUDIO_QUEUE_SIZE = 5000; // Max audio chunks to queue (~200 seconds of audio)
// const MIN_BUFFER_SIZE = 960; // 20ms at 48kHz for low latency (reduced from 100ms)
const FRAME_DURATION_MS = 20; // 20ms frames for lower latency

// Human audio batching constants
const HUMAN_AUDIO_BATCH_SIZE = 1; // Send every 20ms for ultra-low latency (was 3/60ms)

// Adaptive silence detection thresholds (AGGRESSIVE speed optimization)
const SILENCE_THRESHOLD_SHORT = 400;   // For clear end-of-sentence (400ms - VERY FAST response)
const SILENCE_THRESHOLD_MEDIUM = 1000; // For mid-sentence pauses (1s)
const SILENCE_THRESHOLD_LONG = 1800;   // For thinking/searching (1.8s)
const FILLER_ENERGY_RANGE = [50, 150]; // "umm", "ahh" typically in this range
const AUDIO_ENERGY_THRESHOLD = 80; // Speech threshold for VAD and reprompts

// Barge-in settings (VERY CONSERVATIVE to prevent cutting off AI mid-sentence)
const ENABLE_LOCAL_BARGE_IN = true;    // Set to false to disable local barge-in entirely (rely only on Gemini server-side)
const BARGE_IN_ENERGY_THRESHOLD = 700; // Very high - only LOUD speech triggers
const BARGE_IN_FRAME_COUNT = 20;       // 400ms sustained speech required

export class AILiveKitBridge {
    private room: Room | null = null;
    private audioSource: AudioSource | null = null;
    private roomName: string;
    private leadId: number;
    private conversationManager: any; // Using any to avoid circular import if necessary
    private geminiProvider: GeminiProvider;
    private isActive: boolean = false;
    private audioQueue: Buffer[] = [];
    private isProcessingAudioQueue: boolean = false;
    private audioBuffer: Int16Array = new Int16Array(0);

    // Human audio buffering
    private humanAudioBuffer: Buffer[] = [];
    private lastHumanAudioTime: number = 0;
    private isHumanSpeaking: boolean = false;
    private turnCompleteSent: boolean = false; // Track if turn complete was already sent
    private silenceCheckInterval: NodeJS.Timeout | null = null;

    // Adaptive silence detection
    private recentEnergyLevels: number[] = []; // Track last 10 energy levels
    private fillerSoundDetected: boolean = false; // "umm", "ahh" detection
    private speechBurstCount: number = 0; // Number of speech bursts in current turn
    private lastSpeechBurstTime: number = 0; // Time of last speech burst

    // AI speaking state (for echo cancellation)
    private isAISpeaking: boolean = false;
    private aiSpeakingTimeout: NodeJS.Timeout | null = null;
    private bargeInFrames: number = 0; // Tracks sustained high-energy frames during AI speech

    // Reprompt / Follow-up Timer
    private repromptTimeout: NodeJS.Timeout | null = null;
    private readonly REPROMPT_DELAY_MS = 8000; // 5 seconds of silence before reprompting

    constructor(roomName: string, leadId: number, conversationManager: any) {
        this.roomName = roomName;
        this.leadId = leadId;
        this.conversationManager = conversationManager;
        this.geminiProvider = conversationManager.aiProvider;

        // Start silence detection timer
        this.silenceCheckInterval = setInterval(() => {
            this.checkHumanSpeakingState();
        }, 50); // Check every 50ms
    }

    /**
     * Connect AI agent to LiveKit room
     */
    async connect(): Promise<void> {
        try {
            logger.info(`🤖 AI Agent connecting to LiveKit room: ${this.roomName}`);

            // Create room instance
            this.room = new Room();

            // Generate access token for AI agent
            const at = new AccessToken(LIVEKIT_API_KEY, LIVEKIT_API_SECRET, {
                identity: `ai-agent-${this.leadId}`,
                name: `AI Agent (Lead ${this.leadId})`,
            });

            at.addGrant({
                roomJoin: true,
                room: this.roomName,
                canPublish: true,
                canSubscribe: true,
            });

            const token = await at.toJwt();

            // Connect to room
            await this.room.connect(LIVEKIT_URL, token, {
                autoSubscribe: true,
                dynacast: true
            });

            this.isActive = true;
            logger.info(`🤖 AI Agent connected to LiveKit room: ${this.roomName}`);

            // Setup event handlers
            this.setupEventHandlers();

            // Setup audio publishing (AI → LiveKit)
            await this.setupAudioPublishing();

            logger.info(`🤖 AI Agent fully initialized in room: ${this.roomName}`);

        } catch (error: any) {
            logger.error(`❌ Failed to connect AI agent to LiveKit: ${error.message}`);
            throw error;
        }
    }

    /**
     * Setup event handlers for room events
     */
    private setupEventHandlers(): void {
        if (!this.room) return;

        // When a human joins the room, subscribe to their audio
        this.room.on(RoomEvent.TrackSubscribed, (track: any, publication: any, participant: any) => {
            logger.info(`🎧 AI Agent subscribed to track from ${participant.identity}`);

            if (track.kind === TrackKind.KIND_AUDIO) {
                logger.info(`🎤 Audio track available from ${participant.identity}`);

                // This is audio from the human (via Exotel) - send to Gemini
                this.setupHumanAudioStream(track);
            }
        });

        this.room.on(RoomEvent.ParticipantConnected, (participant: any) => {
            logger.info(`👤 Participant connected to AI room: ${participant.identity}`);
            // If the human connects, trigger the AI greeting!
            if (!participant.identity.includes('ai-agent')) {
                logger.info(`👋 Human joined, triggering AI greeting...`);
                setTimeout(async () => {
                    try {
                        await this.conversationManager.generateGreeting();
                    } catch (error: any) {
                        logger.error(`Error generating AI greeting: ${error.message}`);
                    }
                }, 1000); // 1 second delay to ensure audio is fully connected
            }
        });

        this.room.on(RoomEvent.ParticipantDisconnected, (participant: any) => {
            logger.info(`👤 Participant disconnected from AI room: ${participant.identity}`);

            // If the human disconnects, end the AI session
            if (!participant.identity.includes('ai-agent')) {
                logger.info(`🛑 Human disconnected, ending AI session`);
                this.disconnect();
                // Also end the conversation manager to stop Gemini from generating
                this.conversationManager.endConversation().catch((e: any) =>
                    logger.error(`Error ending conversation: ${e.message}`)
                );
            }
        });

        this.room.on(RoomEvent.Disconnected, (reason: any) => {
            logger.warn(`🛑 AI Agent disconnected from LiveKit: ${reason}`);
            this.isActive = false;
        });
    }

    /**
     * Setup audio publishing - AI agent speaks to the room
     */
    private async setupAudioPublishing(): Promise<void> {
        try {
            if (!this.room || !this.room.localParticipant) {
                throw new Error('Room or local participant is not initialized');
            }

            // Create audio source for the AI agent
            this.audioSource = new AudioSource(LIVEKIT_SAMPLE_RATE, LIVEKIT_CHANNELS);

            // Create audio track
            const track = LocalAudioTrack.createAudioTrack('ai-agent-audio', this.audioSource);
            const options = new TrackPublishOptions();
            options.source = TrackSource.SOURCE_MICROPHONE;

            // Publish track to room
            const audioTrack = await this.room.localParticipant.publishTrack(track, options);

            logger.info(`🎙️ AI Agent audio track published: ${audioTrack?.sid || 'unknown'}`);

            // Set up callback for Gemini audio output → LiveKit
            this.geminiProvider.setAudioOutputCallback((audio: Buffer) => {
                this.publishAIAudioToLiveKit(audio);
            });

            // Set up callback for when Gemini completes its turn
            this.geminiProvider.setTurnCompleteCallback(() => {
                // CRITICAL: Gemini says "turn complete" but audio might still be streaming!
                // We MUST wait for the entire audio queue to finish playing
                const queueSize = this.audioQueue.length;
                const bufferSize = this.audioBuffer.length;

                logger.info(`📩 [TURN COMPLETE] Gemini finished generating - Queue: ${queueSize} chunks, Buffer: ${bufferSize} samples`);

                // Clear any pending timeout
                if (this.aiSpeakingTimeout) {
                    clearTimeout(this.aiSpeakingTimeout);
                    this.aiSpeakingTimeout = null;
                }

                // DON'T stop AI speaking yet - let audio finish naturally
                // The processAudioQueue finalizer will handle marking as stopped
                logger.info(`⏳ [TURN COMPLETE] Waiting for audio queue to drain naturally...`);

                // Just reset the reprompt timer after a delay
                // Reduced grace period since queue completion is properly handled in processAudioQueue
                setTimeout(() => {
                    if (this.audioQueue.length === 0 && this.audioBuffer.length < 100) {
                        logger.info(`✅ [TURN COMPLETE] Audio queue drained - ready for next turn`);
                        this.turnCompleteSent = false;
                        this.resetRepromptTimer();
                    } else {
                        logger.info(`⏳ [TURN COMPLETE] Queue still draining: ${this.audioQueue.length} chunks (normal)`);
                    }
                }, 300); // Reduced to 300ms - queue drains on its own
            });

            // Set up callback for when Gemini is interrupted by the user
            this.geminiProvider.setInterruptedCallback(() => {
                logger.info(`🚨 Gemini interrupted by user - stopping playback and clearing buffers`);

                // Immediately clear the audio queue and buffer
                this.audioQueue = [];
                this.audioBuffer = new Int16Array(0);

                // Mark AI as not speaking immediately to allow human audio
                this.isAISpeaking = false;
                this.turnCompleteSent = false;

                // Clear any pending speaking timeouts
                if (this.aiSpeakingTimeout) {
                    clearTimeout(this.aiSpeakingTimeout);
                    this.aiSpeakingTimeout = null;
                }

                // Start reprompt timer
                this.resetRepromptTimer();
            });

        } catch (error: any) {
            logger.error(`❌ Error setting up AI audio publishing: ${error.message}`);
            throw error;
        }
    }

    /**
     * Setup audio stream from human participant → Gemini
     */
    private setupHumanAudioStream(track: any): void {
        try {
            logger.info(`🎧 Setting up human audio stream for track: ${track.sid}`);

            const stream = new AudioStream(track);

            // Process audio frames from human and send to Gemini
            const processAudio = async () => {
                try {
                    logger.info(`🎙️ Starting human audio frame processing loop`);
                    let frameCount = 0;
                    for await (const frame of stream) {
                        frameCount++;
                        if (frameCount % 100 === 0) {
                            logger.info(`🎙️ Processed ${frameCount} human audio frames`);
                        }

                        if (!this.isActive) {
                            logger.info(`🛑 AI session inactive, stopping audio processing after ${frameCount} frames`);
                            break;
                        }

                        // Convert LiveKit audio (48kHz, Int16) to format Gemini expects
                        await this.sendHumanAudioToGemini(frame);
                    }
                    logger.info(`🏁 Human audio processing loop ended after ${frameCount} frames`);
                } catch (error: any) {
                    if (this.isActive) {
                        logger.error(`❌ Error in human audio processing: ${error.message}`);
                        logger.error(`Stack: ${error.stack}`);
                    }
                }
            };

            // Start processing in background
            processAudio().catch(error => {
                if (this.isActive) {
                    logger.error(`❌ Human audio processing failed: ${error.message}`);
                }
            });

        } catch (error: any) {
            logger.error(`❌ Error setting up human audio stream: ${error.message}`);
        }
    }

    /**
     * Calculate audio energy level (simple VAD)
     */
    private calculateAudioEnergy(samples: Int16Array | Buffer): number {
        let rawSamples: Int16Array;
        if (Buffer.isBuffer(samples)) {
            rawSamples = new Int16Array(samples.buffer, samples.byteOffset, samples.length / 2);
        } else {
            rawSamples = samples;
        }
        let sum = 0;
        for (let i = 0; i < rawSamples.length; i++) {
            sum += Math.abs(rawSamples[i]);
        }
        return sum / (rawSamples.length || 1);
    }

    /**
     * Send human audio from LiveKit to Gemini
     * Batches frames to reduce API calls and improve efficiency
     */
    private async sendHumanAudioToGemini(frame: any): Promise<void> {
        if (!this.isActive) return;

        try {
            // Human audio is sent continuously to allow server-side VAD barge-in/interruption detection

            let samples48k: Int16Array;

            if (frame.data instanceof Float32Array) {
                samples48k = new Int16Array(frame.data.length);
                for (let i = 0; i < frame.data.length; i++) {
                    const sample = Math.max(-1, Math.min(1, frame.data[i]));
                    samples48k[i] = sample * 32767;
                }
            } else if (frame.data instanceof Int16Array) {
                // Create a direct view on the slice
                samples48k = new Int16Array(frame.data.buffer, frame.data.byteOffset, frame.data.length);
            } else if (frame.data instanceof Uint8Array || Buffer.isBuffer(frame.data)) {
                // Safe copy to avoid any alignment (start offset must be a multiple of 2) or pool allocation issues
                const copiedBuffer = Buffer.from(frame.data);
                samples48k = new Int16Array(copiedBuffer.buffer, copiedBuffer.byteOffset, copiedBuffer.length / 2);
            } else {
                logger.warn(`⚠️ Unknown human audio frame data type: ${frame.data?.constructor?.name}`);
                return;
            }

            // Log details of the frame periodically
            if (Math.random() < 0.01) {
                logger.info(`🔊 Human Audio Frame: samples=${samples48k.length}, sampleRate=${frame.sampleRate}, channels=${frame.numChannels || frame.numberOfChannels}`);
            }

            // Calculate energy level for Voice Activity Detection (VAD)
            const energy = this.calculateAudioEnergy(samples48k);

            // 🔇 Advanced Barge-In & Echo Cancellation (VERY CONSERVATIVE to avoid false cutoffs)
            if (this.isAISpeaking && ENABLE_LOCAL_BARGE_IN) {
                // Only LOUD, sustained human speech should trigger barge-in
                if (energy < BARGE_IN_ENERGY_THRESHOLD) {
                    this.bargeInFrames = 0; // Reset counter on low energy (ignore echo)
                    return;
                } else {
                    this.bargeInFrames++;
                    // Require sustained speech to ensure it's DEFINITELY REAL human speech
                    if (this.bargeInFrames >= BARGE_IN_FRAME_COUNT) {
                        logger.info(`🚨 [BARGE-IN] User interrupting (energy: ${energy.toFixed(0)}, sustained ${BARGE_IN_FRAME_COUNT * 20}ms)`);

                        // Clear audio queue and buffer instantly
                        this.audioQueue = [];
                        this.audioBuffer = new Int16Array(0);

                        // Mark AI as stopped speaking
                        this.isAISpeaking = false;
                        this.turnCompleteSent = false;

                        if (this.aiSpeakingTimeout) {
                            clearTimeout(this.aiSpeakingTimeout);
                            this.aiSpeakingTimeout = null;
                        }

                        this.resetRepromptTimer();
                        this.bargeInFrames = 0;
                    } else if (this.bargeInFrames % 5 === 0) {
                        // Log progress every 5 frames to see if we're getting sustained energy
                        logger.info(`🔊 [BARGE-IN CHECK] Sustained energy: ${energy.toFixed(0)}, frames: ${this.bargeInFrames}/${BARGE_IN_FRAME_COUNT}`);
                    }
                }
            } else {
                this.bargeInFrames = 0; // Reset when AI is not speaking or barge-in disabled
            }

            const isSpeech = energy >= AUDIO_ENERGY_THRESHOLD;

            // Track recent energy levels for pattern detection (keep last 10 frames)
            this.recentEnergyLevels.push(energy);
            if (this.recentEnergyLevels.length > 10) {
                this.recentEnergyLevels.shift();
            }

            // Detect filler sounds ("umm", "ahh") - sustained mid-range energy
            const isFillerSound = energy >= FILLER_ENERGY_RANGE[0] &&
                                  energy <= FILLER_ENERGY_RANGE[1] &&
                                  this.recentEnergyLevels.filter(e =>
                                      e >= FILLER_ENERGY_RANGE[0] && e <= FILLER_ENERGY_RANGE[1]
                                  ).length >= 3; // At least 3 consecutive frames in filler range

            if (isFillerSound) {
                this.fillerSoundDetected = true;
                // Reset after 2 seconds if no more filler sounds
                setTimeout(() => { this.fillerSoundDetected = false; }, 2000);
            }

            // If human is speaking (energy above threshold), reset the reprompt timer and update last speech time
            if (isSpeech) {
                this.resetRepromptTimer();
                const now = Date.now();

                // Detect speech bursts (multiple start/stop patterns = thinking mid-sentence)
                if (now - this.lastSpeechBurstTime > 300) {
                    this.speechBurstCount++;
                    this.lastSpeechBurstTime = now;
                }

                this.lastHumanAudioTime = now;

                if (!this.isHumanSpeaking) {
                    this.isHumanSpeaking = true;
                    this.turnCompleteSent = false; // Reset turn complete flag for new speech
                    this.speechBurstCount = 1; // Reset burst counter
                    logger.info(`🎙️  Human started speaking (energy: ${energy.toFixed(0)})`);
                }
            }

            // Debug: Log energy levels periodically
            if (Math.random() < 0.01) { // Log 1% of frames
                logger.info(`🎚️  Audio energy: ${energy.toFixed(0)}, threshold: ${AUDIO_ENERGY_THRESHOLD}`);
            }

            // Downsample dynamically based on frame sampleRate to 16kHz
            const sampleRate = frame.sampleRate || 48000;
            let downsampled: Buffer;

            if (sampleRate === 48000) {
                downsampled = this.downsample48kTo16k(samples48k);
            } else if (sampleRate === 16000) {
                // Already 16kHz, just convert to Buffer directly
                downsampled = Buffer.from(samples48k.buffer, samples48k.byteOffset, samples48k.byteLength);
            } else if (sampleRate === 8000) {
                // Upsample 8kHz to 16kHz
                downsampled = this.upsample8kTo16k(samples48k);
            } else {
                // Fallback: assume 48kHz
                downsampled = this.downsample48kTo16k(samples48k);
            }

            // Add to buffer for batching
            this.humanAudioBuffer.push(downsampled);

            // Reset turn complete flag when new speech is detected
            if (isSpeech && !this.isAISpeaking && this.turnCompleteSent) {
                logger.info(`🔄 New human speech detected after premature turn complete - continuing conversation`);
                this.turnCompleteSent = false;

                // Send a small audio chunk immediately to signal continuation
                await this.flushHumanAudioBuffer(false);
            }

            // Send when we have enough frames (100ms worth)
            if (this.humanAudioBuffer.length >= HUMAN_AUDIO_BATCH_SIZE) {
                await this.flushHumanAudioBuffer();
            }

        } catch (error: any) {
            logger.error(`❌ Error processing human audio frame: ${error.message}`);
        }
    }

    /**
     * Flush batched human audio to Gemini
     */
    private async flushHumanAudioBuffer(isEndOfTurn: boolean = false): Promise<void> {
        if (this.humanAudioBuffer.length === 0) return;

        try {
            // Concatenate all buffered frames
            const totalLength = this.humanAudioBuffer.reduce((sum, buf) => sum + buf.length, 0);
            const combined = Buffer.concat(this.humanAudioBuffer, totalLength);

            // Clear buffer
            const frameCount = this.humanAudioBuffer.length;
            this.humanAudioBuffer = [];

            // Calculate average energy of the audio being sent
            const avgEnergy = this.calculateAudioEnergy(combined);

            // Send to Gemini with turn completion flag
            await this.geminiProvider.streamAudio(combined, isEndOfTurn);

            logger.info(`🎤 Sent ${frameCount} frames (${combined.length} bytes, avg energy: ${avgEnergy.toFixed(0)}) to Gemini, endOfTurn: ${isEndOfTurn}`);

        } catch (error: any) {
            logger.error(`❌ Error flushing human audio buffer: ${error.message}`);
        }
    }

    /**
     * Check for silence and flush buffer if human stopped speaking
     * Uses ADAPTIVE thresholds based on speech patterns
     */
    private checkHumanSpeakingState(): void {
        if (!this.isHumanSpeaking) return;

        const timeSinceLastAudio = Date.now() - this.lastHumanAudioTime;

        // 🧠 ADAPTIVE SILENCE DETECTION
        let silenceThreshold = SILENCE_THRESHOLD_SHORT; // Default: 800ms

        // CASE 1: Filler sound detected ("umm", "ahh") → User is thinking
        if (this.fillerSoundDetected) {
            silenceThreshold = SILENCE_THRESHOLD_LONG; // 2.5s - give them time to think
            if (Math.random() < 0.1) {
                logger.info(`🤔 Filler detected - using LONG threshold (${silenceThreshold}ms)`);
            }
        }
        // CASE 2: Multiple speech bursts → Mid-sentence pauses
        else if (this.speechBurstCount >= 2) {
            silenceThreshold = SILENCE_THRESHOLD_MEDIUM; // 1.5s - allow pauses between phrases
            if (Math.random() < 0.1) {
                logger.info(`💬 Multiple bursts (${this.speechBurstCount}) - using MEDIUM threshold (${silenceThreshold}ms)`);
            }
        }
        // CASE 3: Single continuous speech → Clear sentence end
        else {
            silenceThreshold = SILENCE_THRESHOLD_SHORT; // 800ms - fast response
            if (Math.random() < 0.1) {
                logger.info(`✅ Continuous speech - using SHORT threshold (${silenceThreshold}ms)`);
            }
        }

        if (timeSinceLastAudio > silenceThreshold) {
            logger.info(`🤫 Detected silence (${timeSinceLastAudio}ms since last speech, threshold: ${silenceThreshold}ms)`);

            // Only send turn complete if we haven't already sent one for this turn
            if (!this.turnCompleteSent) {
                // Flush remaining audio with turn end signal ONLY if there's audio to send
                if (this.humanAudioBuffer.length > 0) {
                    logger.info(`   Flushing ${this.humanAudioBuffer.length} remaining frames and signaling turn end`);
                    this.flushHumanAudioBuffer(true); // Signal end of user's turn
                    this.turnCompleteSent = true;
                } else {
                    // Send empty turn complete signal to trigger response
                    logger.info(`   No audio in buffer, sending empty turn complete signal`);
                    this.geminiProvider.streamAudio(Buffer.alloc(0), true);
                    this.turnCompleteSent = true;
                }
            } else {
                logger.info(`   Turn complete already sent for this turn, skipping duplicate`);
            }

            // Reset detection state for next turn
            this.isHumanSpeaking = false;
            this.fillerSoundDetected = false;
            this.speechBurstCount = 0;
            this.recentEnergyLevels = [];
        }
    }

    /**
     * Publish AI audio from Gemini to LiveKit room
     * Queues audio for smooth, buffered playback
     */
    private async publishAIAudioToLiveKit(audioData: Buffer): Promise<void> {
        if (!this.audioSource || !this.isActive) {
            logger.warn(`⚠️ Cannot publish AI audio - source not ready. audioSource exists: ${!!this.audioSource}, isActive: ${this.isActive}`);
            return;
        }

        try {
            const timestamp = Date.now();
            logger.info(`🎵 [AUDIO IN] ${audioData.length} bytes from Gemini | Queue: ${this.audioQueue.length} | Buffer: ${this.audioBuffer.length} | Time: ${timestamp}`);

            // Mark AI as speaking (for echo cancellation)
            const wasNotSpeaking = !this.isAISpeaking;
            if (wasNotSpeaking) {
                this.isAISpeaking = true;
                logger.info(`🔇 [AI START] AI started speaking - muting human audio input`);
                // Clear any buffered human audio to prevent echo
                this.humanAudioBuffer = [];
                // Clear reprompt timer since AI is now speaking
                this.clearRepromptTimer();
            }

            // Reset the timeout - AI is still speaking
            if (this.aiSpeakingTimeout) {
                clearTimeout(this.aiSpeakingTimeout);
            }

            // Set timeout to mark AI as stopped speaking (5000ms after last audio as fallback)
            // This is a safety fallback - the primary signal is turnComplete from Gemini
            this.aiSpeakingTimeout = setTimeout(() => {
                if (this.isAISpeaking) {
                    this.isAISpeaking = false;
                    logger.warn(`🎙️ AI stopped speaking (timeout fallback after 5s) - resuming human audio input`);
                }
            }, 5000); // 5s fallback timeout - much longer to avoid false triggers during normal speech

            // Check queue size to prevent memory issues and overlapping
            if (this.audioQueue.length >= MAX_AUDIO_QUEUE_SIZE) {
                logger.warn(`⚠️ Audio queue full (${this.audioQueue.length} items), dropping oldest chunk to prevent overlap`);
                this.audioQueue.shift();
            }

            // Add to queue for buffered processing
            this.audioQueue.push(audioData);
            logger.info(`📥 Audio queued. Queue size: ${this.audioQueue.length}, Processing: ${this.isProcessingAudioQueue}`);

            // Start processing immediately if not already running
            if (!this.isProcessingAudioQueue) {
                logger.info(`🚀 Starting audio queue processing...`);
                // Don't await to prevent blocking
                setImmediate(() => this.processAudioQueue());
            }

        } catch (error: any) {
            logger.error(`❌ Error queueing AI audio: ${error.message}`);
        }
    }

    /**
     * Process audio queue with buffering for smooth playback
     * Optimized for low latency while maintaining audio quality
     */
    private async processAudioQueue(): Promise<void> {
        if (this.isProcessingAudioQueue || !this.isActive || !this.audioSource) {
            logger.warn(`⚠️ Cannot process audio queue: isProcessing=${this.isProcessingAudioQueue}, isActive=${this.isActive}, hasAudioSource=${!!this.audioSource}`);
            return;
        }

        logger.info(`🎬 Starting audio queue processing, queue size: ${this.audioQueue.length}`);
        this.isProcessingAudioQueue = true;

        let framesPublished = 0;
        let totalAudioProcessed = 0;

        try {
            const SAMPLES_PER_FRAME = LIVEKIT_SAMPLE_RATE * FRAME_DURATION_MS / 1000; // 960 samples for 20ms at 48kHz
            let targetFrameTime = Date.now();

            logger.info(`📊 SAMPLES_PER_FRAME: ${SAMPLES_PER_FRAME}, LIVEKIT_SAMPLE_RATE: ${LIVEKIT_SAMPLE_RATE}, FRAME_DURATION_MS: ${FRAME_DURATION_MS}`);

            while (this.isActive && this.audioSource) {
                // Process all queued audio chunks first
                while (this.audioQueue.length > 0) {
                    const audioData = this.audioQueue.shift();
                    if (!audioData) continue;

                    logger.info(`📦 Processing audio chunk: ${audioData.length} bytes`);

                    // Upsample 24kHz → 48kHz with high-quality interpolation
                    const upsampled = this.upsample24kTo48k(audioData);
                    const samples = new Int16Array(upsampled.buffer, upsampled.byteOffset, upsampled.length / 2);

                    logger.info(`⬆️  Upsampled: ${samples.length} samples (${audioData.length / 2} → ${samples.length})`);

                    // Preprocess to remove artifacts
                    const processed = this.preprocessAudio(samples);

                    // Accumulate into buffer
                    const newBuffer = new Int16Array(this.audioBuffer.length + processed.length);
                    newBuffer.set(this.audioBuffer);
                    newBuffer.set(processed, this.audioBuffer.length);
                    this.audioBuffer = newBuffer;

                    totalAudioProcessed += audioData.length;
                    logger.info(`📊 Audio buffer now has ${this.audioBuffer.length} samples`);
                }

                // Exit if no data in buffer
                if (this.audioBuffer.length < SAMPLES_PER_FRAME) {
                    if (this.audioQueue.length > 0) {
                        // More data arrived in queue while we were yielding, process it
                        continue;
                    } else {
                        // Not enough data for a frame, exit loop and wait for next publishAIAudioToLiveKit call
                        logger.info(`⏸️  Buffer too small: ${this.audioBuffer.length} < ${SAMPLES_PER_FRAME}, queue: ${this.audioQueue.length}, exiting loop`);
                        break; 
                    }
                }

                // Extract frame
                const chunk = this.audioBuffer.slice(0, SAMPLES_PER_FRAME);
                this.audioBuffer = this.audioBuffer.slice(SAMPLES_PER_FRAME);

                try {
                    // Create and publish frame
                    const audioFrame = new AudioFrame(
                        chunk,
                        LIVEKIT_SAMPLE_RATE,
                        LIVEKIT_CHANNELS,
                        chunk.length
                    );
                    await this.audioSource.captureFrame(audioFrame);
                    framesPublished++;

                    if (framesPublished % 10 === 0) {
                        logger.info(`🎤 Published ${framesPublished} audio frames to LiveKit`);
                    }

                    // Precise drift-free timing - target exactly 20ms frame delivery rate
                    targetFrameTime += FRAME_DURATION_MS;
                    const delay = targetFrameTime - Date.now();
                    if (delay > 0) {
                        await new Promise(resolve => setTimeout(resolve, delay));
                    } else if (delay < -100) {
                        // Reset target time if we fall too far behind (e.g. during CPU spikes)
                        targetFrameTime = Date.now();
                    }

                } catch (frameError: any) {
                    logger.error(`❌ Frame capture error: ${frameError.message}`);
                    logger.error(`Stack: ${frameError.stack}`);
                    // Continue processing remaining frames
                }
            }
        } catch (error: any) {
            logger.error(`❌ Error processing audio queue: ${error.message}`);
            logger.error(`Stack trace: ${error.stack}`);
        } finally {
            this.isProcessingAudioQueue = false;
            logger.info(`🏁 Finished processing audio queue. Frames published: ${framesPublished}, Total audio: ${totalAudioProcessed} bytes, Remaining: ${this.audioQueue.length} chunks, Buffer: ${this.audioBuffer.length} samples`);

            // CRITICAL: If queue is truly empty and AI was speaking, mark as stopped
            // This is the CANONICAL place to stop AI - not in turn complete callback!
            if (this.audioQueue.length === 0 && this.audioBuffer.length === 0 && this.isAISpeaking) {
                logger.info(`✅ [QUEUE COMPLETE] All audio played - AI stopped speaking, ready for human input`);
                this.isAISpeaking = false;
                this.turnCompleteSent = false;
                this.resetRepromptTimer();
            }

            // Check if AI finished speaking final words and call needs to end
            if (this.audioQueue.length === 0 && this.audioBuffer.length === 0 && this.conversationManager.shouldEnd() && this.isActive) {
                logger.info(`🏁 shouldEndCall is true - AI agent initiating clean call end`);
                setImmediate(async () => {
                    try {
                        await this.conversationManager.endConversation();
                    } catch (err: any) {
                        logger.error(`Error ending conversation: ${err.message}`);
                    }
                    try {
                        await this.disconnect();
                    } catch (err: any) {
                        logger.error(`Error disconnecting bridge: ${err.message}`);
                    }
                });
                return;
            }

            // If more audio arrived while processing, restart
            if (this.audioQueue.length > 0 && this.isActive) {
                logger.info(`🔄 Restarting audio queue processing for ${this.audioQueue.length} more chunks`);
                // Use setImmediate to avoid stack overflow
                setImmediate(() => this.processAudioQueue());
            }
        }
    }

    /**
     * Preprocess audio to remove DC offset and prevent clipping
     * Reduces clicks, pops, and distortion
     */
    private preprocessAudio(samples: Int16Array): Int16Array {
        if (samples.length === 0) return samples;

        // Calculate DC offset (average sample value)
        let sum = 0;
        for (let i = 0; i < samples.length; i++) {
            sum += samples[i];
        }
        const dcOffset = Math.round(sum / samples.length);

        const processed = new Int16Array(samples.length);

        for (let i = 0; i < samples.length; i++) {
            // Remove DC offset to prevent pops/clicks
            let sample = samples[i] - dcOffset;

            // Soft clipping to prevent distortion
            // Compress samples above 85% of max range
            const threshold = 28000;
            if (Math.abs(sample) > threshold) {
                const excess = Math.abs(sample) - threshold;
                const compressed = threshold + (excess * 0.3); // 70% reduction
                sample = sample > 0 ? compressed : -compressed;
            }

            // Clamp to valid Int16 range
            processed[i] = Math.max(-32768, Math.min(32767, Math.round(sample)));
        }

        return processed;
    }

    /**
     * Downsample 48kHz audio to 8kHz (for Gemini)
     */
    /**
     * Downsample from 48kHz to 16kHz (preserves better quality than 8kHz)
     */
    private downsample48kTo16k(samples48k: Int16Array): Buffer {
        const samples16k = new Int16Array(Math.floor(samples48k.length / 3));

        for (let i = 0; i < samples16k.length; i++) {
            // Average every 3 samples for better quality
            let sum = 0;
            for (let j = 0; j < 3; j++) {
                sum += samples48k[i * 3 + j] || 0;
            }
            samples16k[i] = Math.round(sum / 3);
        }

        return Buffer.from(samples16k.buffer, samples16k.byteOffset, samples16k.byteLength);
    }

    /**
     * Upsample from 8kHz to 16kHz using linear interpolation
     */
    private upsample8kTo16k(samples8k: Int16Array): Buffer {
        const samples16k = new Int16Array(samples8k.length * 2);

        for (let i = 0; i < samples8k.length; i++) {
            samples16k[i * 2] = samples8k[i];
            if (i < samples8k.length - 1) {
                samples16k[i * 2 + 1] = Math.round((samples8k[i] + samples8k[i + 1]) / 2);
            } else {
                samples16k[i * 2 + 1] = samples8k[i];
            }
        }

        return Buffer.from(samples16k.buffer, samples16k.byteOffset, samples16k.byteLength);
    }

    /**
     * Legacy downsample from 48kHz to 8kHz (kept for reference, but not used)
     */
    // private downsample48kTo8k(audio48k: Buffer): Buffer {
    //     const samples48k = new Int16Array(audio48k.buffer, audio48k.byteOffset, audio48k.length / 2);
    //     const samples8k = new Int16Array(Math.floor(samples48k.length / 6));

    //     for (let i = 0; i < samples8k.length; i++) {
    //         // Average every 6 samples
    //         let sum = 0;
    //         for (let j = 0; j < 6; j++) {
    //             sum += samples48k[i * 6 + j] || 0;
    //         }
    //         samples8k[i] = Math.round(sum / 6);
    //     }

    //     return Buffer.from(samples8k.buffer);
    // }

    /**
     * Upsample 24kHz audio to 48kHz (for LiveKit) using linear interpolation
     */
    private upsample24kTo48k(audio24k: Buffer): Buffer {
        // Guarantee 0-offset aligned buffer copy to prevent any RangeError alignment issues
        const u8 = new Uint8Array(audio24k.length);
        u8.set(audio24k);
        const samples24k = new Int16Array(u8.buffer, 0, u8.length / 2);
        const samples48k = new Int16Array(samples24k.length * 2);

        for (let i = 0; i < samples24k.length; i++) {
            const curr = samples24k[i];
            samples48k[i * 2] = curr;
            if (i < samples24k.length - 1) {
                samples48k[i * 2 + 1] = Math.round((curr + samples24k[i + 1]) / 2);
            } else {
                samples48k[i * 2 + 1] = curr;
            }
        }

        return Buffer.from(samples48k.buffer, 0, samples48k.byteLength);
    }

    /**
     * Disconnect AI agent from LiveKit
     */
    async disconnect(): Promise<void> {
        try {
            logger.info(`🛑 Disconnecting AI agent from LiveKit room: ${this.roomName}`);

            this.isActive = false;

            // Clear reprompt timer
            this.clearRepromptTimer();

            // Stop silence check timer
            if (this.silenceCheckInterval) {
                clearInterval(this.silenceCheckInterval);
                this.silenceCheckInterval = null;
            }

            // Clear AI speaking timeout
            if (this.aiSpeakingTimeout) {
                clearTimeout(this.aiSpeakingTimeout);
                this.aiSpeakingTimeout = null;
            }

            // Flush any remaining human audio with turn completion
            if (this.humanAudioBuffer.length > 0) {
                await this.flushHumanAudioBuffer(true);
            }

            // Clear audio queue and buffer
            this.audioQueue = [];
            this.audioBuffer = new Int16Array(0);
            this.humanAudioBuffer = [];

            // Wait for audio processing to complete
            let waitCount = 0;
            while (this.isProcessingAudioQueue && waitCount < 50) {
                await new Promise(resolve => setTimeout(resolve, 100));
                waitCount++;
            }

            // Close audio source
            if (this.audioSource) {
                this.audioSource.close();
                this.audioSource = null;
            }

            // Disconnect from room
            if (this.room) {
                await this.room.disconnect();
                this.room = null;
            }

            logger.info(`🛑 AI agent disconnected from LiveKit`);

        } catch (error: any) {
            logger.error(`❌ Error disconnecting AI agent: ${error.message}`);
        }
    }

    /**
     * Start/Reset the reprompt timer when silence starts
     */
    private resetRepromptTimer(): void {
        this.clearRepromptTimer();

        if (!this.isActive) return;

        logger.info(`⏱️ Starting reprompt timer for ${this.REPROMPT_DELAY_MS}ms`);
        this.repromptTimeout = setTimeout(() => {
            this.triggerReprompt();
        }, this.REPROMPT_DELAY_MS);
    }

    /**
     * Clear the reprompt timer when speech/turn transitions happen
     */
    private clearRepromptTimer(): void {
        if (this.repromptTimeout) {
            clearTimeout(this.repromptTimeout);
            this.repromptTimeout = null;
            logger.info(`⏱️ Reprompt timer cleared`);
        }
    }

    private triggerReprompt(): void {
        if (!this.isActive || this.isAISpeaking) return;

        logger.info(`⏰ Reprompt timer fired! Forcing AI to speak...`);

        const repromptText = `[SYSTEM] The customer has been silent. Please politely prompt them to speak or ask if they can hear you, in a polite telecaller tone.`;

        this.geminiProvider.sendReprompt(repromptText).catch((error) => {
            logger.error(`Failed to send reprompt: ${error.message}`);
        });
    }
}

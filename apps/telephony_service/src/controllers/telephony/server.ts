#!/usr/bin/env node
/**
 * Exotel-LiveKit WebSocket Server - Node.js Implementation (Fixed)
 * Flow: Human -> Exotel -> WebSocket -> LiveKit -> Agent -> LiveKit -> WebSocket -> Exotel -> Human
 */

import {ScellcareLead} from '@transcell-backend/shared-utils';
import {getOne} from '@transcell-backend/shared-utils';
const express = require('express');
const { performance } = require('perf_hooks');
const WebSocket = require('ws');
const { v4: uuidv4 } = require('uuid');
const cors = require('cors');
const { AccessToken, RoomServiceClient } = require('livekit-server-sdk');
// Replace livekit-client with @livekit/rtc-node for server-side usage
const { Room, RoomEvent, TrackKind, AudioSource, AudioStream, AudioFrame,  TrackPublishOptions, TrackSource} = require('@livekit/rtc-node');
require('dotenv').config();
// const axios = require('axios');
// const { getProvider } = require('./providers');
const { ExotelProvider } = require('./exotel');
// const { unmaskAgentId } = require('./utils/agentIdMask');

// Configure logging
const winston = require('winston');
const logger = winston.createLogger({
    level: 'info', 
    format: winston.format.combine(
        winston.format.timestamp(),
        winston.format.printf(({ timestamp, level, message }:any) => {
            return `${timestamp} - ${level.toUpperCase()} - ${message}`;
        })
    ),
    transports: [
        new winston.transports.Console(),
        // new winston.transports.File({ filename: 'server.log' })
    ]
});

// Configuration
const LIVEKIT_URL = process.env.LIVEKIT_URL;
const LIVEKIT_API_KEY = process.env.LIVEKIT_API_KEY;
const LIVEKIT_API_SECRET = process.env.LIVEKIT_API_SECRET;

const LIVEKIT_SAMPLE_RATE = 48000; // LiveKit default is 48kHz
const LIVEKIT_CHANNELS = 1;        // Mono
// const LIVEKIT_BIT_DEPTH = 16;      // 16-bit signed integers

// Global storage
const sessions = new Map();
const activeSessions = new Map();
// Pending participant attributes keyed by agentId (consumed at LiveKit connect)
const pendingAgentAttributes = new Map();

// function setPendingAgentAttributes(agentId:any, attributes:any) {
//     if (!agentId || !attributes) return;
//     const key = String(agentId);
//     const existing = pendingAgentAttributes.get(key) || {};
//     pendingAgentAttributes.set(key, { ...existing, ...attributes });
// }

// function consumePendingAgentAttributes(agentId:any) {
//     if (!agentId) return null;
//     const key = String(agentId);
//     const attrs = pendingAgentAttributes.get(key) || null;
//     if (attrs) pendingAgentAttributes.delete(key);
//     return attrs;
// }

// Audio conversion helpers are implemented per-session in the session class below

// Helpers to build public URLs
function buildPublicBase(protocolPreference:any) {
    const host = process.env.PUBLIC_HOSTNAME || 'localhost';
    if (protocolPreference === 'ws') {
        return `wss://${host}`;
    } else {
        return `https://${host}`;
    }
}

function buildWsUrl(sessionId:any) {
    return `${buildPublicBase('ws')}/audio-stream/${sessionId}`;
}

// function extractProviderConfigFromMetadata(metadata:any, providerName:any) {
//     try {
//         if (!metadata) return null;
//         let configuration = metadata;
//         if (!configuration) return null;
//         if (typeof configuration === 'string') {
//             configuration = JSON.parse(configuration);
//         }
//         const telephony = configuration.telephony || {};
//         const cfg = telephony.config || telephony;
//         if (!cfg) return null;
//         if (providerName === 'exotel') {
//             const extractedData =  {
//                 sub_domain: cfg.sub_domain,
//                 account_sid: cfg.account_sid,
//                 api_key: cfg.api_key,
//                 api_token: cfg.api_token,
//                 app_id: cfg.app_id,
//                 default_from: cfg.phone,
//             };

//             logger.info(`Extracted Exotel provider config: ${JSON.stringify(extractedData)}`);

//             return extractedData;
//         }
//         return cfg;
//     } catch (e) {
//         return null;
//     }
// }

// function getProviderNameFromMetadata(metadata:any) {
//     try {
//         if (!metadata) return null;
//         let configuration = metadata;
//         if (typeof configuration === 'string') {
//             configuration = JSON.parse(configuration);
//         }
//         const telephony = configuration.telephony || {};
//         const p = telephony.provider || telephony.name || telephony.type;
//         if (typeof p === 'string') return p.toLowerCase();
//         if (typeof p?.name === 'string') return p.name.toLowerCase();
//         return null;
//     } catch (_) {
//         return null;
//     }
// }

class TelephonySession {
    sessionId: any;
    roomName: any;
    providerName: any;
    providerAdapter: any;
    agentId1: any;
    websocket: any;
    audioInputQueue: any[];
    isActive: boolean;
    keepaliveInterval: any;
    agentAudioTrack: any;
    audioOutputBuffer: any[];
    audioDeliveryInterval: any;
    resampleCarry: any[];
    exotelSampleQueue: any[];
    packetSendTargetNs: number;
    packetDriftNs: number;
    jitterBuffer: any[];
    maxJitterPackets: number;
    humanSpeakingUntilMs: number;
    upsamplePrevSample: any;
    streamSid: any;
    callSid: any;
    roomServiceClient: any;
    liveKitRoom: any;
    audioSource: any;

    constructor(sessionId: any, roomName: any, providerName: any, providerAdapter: any, agentId1: any) {
        this.sessionId = sessionId;
        this.roomName = roomName;
        this.providerName = providerName;
        this.providerAdapter = providerAdapter;
        // this.agentId = agentId || null;
        this.websocket = null;
        this.audioInputQueue = [];
        this.isActive = false;
        this.keepaliveInterval = null;
        this.agentAudioTrack = null; // Store agent track until WebSocket connects
        
        // Audio buffering for smooth delivery
        this.audioOutputBuffer = [];
        this.audioDeliveryInterval = null;

        // Resampling and packetization state (agent → Exotel)
        this.resampleCarry = [];            // leftover 48k samples (<6) carried across frames
        this.exotelSampleQueue = [];        // queued 8k Int16 samples waiting to be packetized
        this.packetSendTargetNs = 0;        // target time for next packet
        this.packetDriftNs = 0;             // accumulated drift correction
        this.jitterBuffer = [];             // tiny jitter buffer of packets (buffers occasional gaps)
        this.maxJitterPackets = 3;          // up to ~60ms
        this.humanSpeakingUntilMs = 0;      // VAD window for ducking agent audio
        this.upsamplePrevSample = null;     // continuity for 8k→48k linear upsampler

        // Provider stream properties
        this.streamSid = null;
        this.callSid = null;

        // LiveKit components
        this.roomServiceClient = null;
        this.liveKitRoom = null;
        this.audioSource = null;
        this.agentAudioTrack = null;

        logger.info(`Created session: ${sessionId} provider=${providerName}  room=${roomName}`);
    }

    /**
     * Create LiveKit room using Room Service API
     */
    async createLiveKitRoom() {
        try {
            // Initialize room service client
            this.roomServiceClient = new RoomServiceClient(
                LIVEKIT_URL,
                LIVEKIT_API_KEY,
                LIVEKIT_API_SECRET
            );

            // Create room
            const roomOptions = {
                name: this.roomName,
                emptyTimeout: 10 * 60, // 10 minutes
                maxParticipants: 5
            };

            const roomInfo = await this.roomServiceClient.createRoom(roomOptions);
            logger.info(`Created LiveKit room: ${roomInfo.name}`);

            // Connect to the room
            await this.connectToLiveKitRoom();
            return true;

        } catch (error:any) {
            logger.error(`Error creating LiveKit room: ${error.message}`);
            return false;
        }
    }

    /**
     * Connect to LiveKit room using Node.js SDK
     */
    async connectToLiveKitRoom() {
        try {
            logger.info(`Connecting to LiveKit room: ${this.roomName}`);

            // Create room instance using Node.js SDK
            this.liveKitRoom = new Room();


            // Fetch agent metadata if agentId present
            // let agentMetadata = undefined;
            // if (this.agentId) {
            //     try {
            //         const metaResp = await axios.post(process.env.METADATA_URL, { agent_id: this.agentId });
            //         if (metaResp?.data?.success) {
            //             agentMetadata = metaResp.data.metadata;
            //             // @ts-expect-error - fetchedAgentMetadata is being cached dynamically
            //             this.fetchedAgentMetadata = agentMetadata; // cache for outbound
            //             logger.info(`Fetched agent metadata for ${this.agentId}`);
            //         } else {
            //             logger.warn(`Agent metadata fetch returned non-success for ${this.agentId}`);
            //         }
            //     } catch (err:any) {
            //         logger.warn(`Failed to fetch agent metadata for ${this.agentId}: ${err.message}`);
            //     }
            // }

            // Generate access token, include metadata if available
            const tokenOptions:any = {
                identity: `${this.providerName}-${this.sessionId}`,
                name: `Session ${this.sessionId}`,
                // metadata: agentMetadata || undefined,
            };
            // Attach participant attributes if present for this agent
            // const pendingAttrs = consumePendingAgentAttributes(this.agentId);
            // logger.info(`Pending attributes for agentId=${this.agentId} (key=${String(this.agentId)}): ${JSON.stringify(pendingAttrs)}`);
            // if (pendingAttrs && Object.keys(pendingAttrs).length > 0) {
            //     tokenOptions.attributes = Object.fromEntries(
            //         Object.entries(pendingAttrs).map(([k, v]) => [k, v == null ? '' : String(v)])
            //     );
            //     logger.info(`Attached participant attributes for agentId=${this.agentId}: ${JSON.stringify(tokenOptions.attributes)}`);
            // }
            const at = new AccessToken(LIVEKIT_API_KEY, LIVEKIT_API_SECRET, tokenOptions);

            at.addGrant({
                roomJoin: true,
                room: this.roomName,
                canPublish: true,
                canSubscribe: true,
            });

            const token = await at.toJwt();

            // Connect to room
            await this.liveKitRoom.connect(LIVEKIT_URL, token, {
                autoSubscribe: true, dynacast: true
            });

            logger.info(`Connected to LiveKit room: ${this.roomName}`)

                    // Setup event handlers
            this.liveKitRoom.on(RoomEvent.TrackSubscribed, (track:any, publication:any, participant:any) => {
                logger.info(`Track subscribed from ${participant.identity}`);
                if (track.kind === TrackKind.KIND_AUDIO) {
                    // This is the agent's audio - send to Telephony provider
                    logger.info(`Agent audio track available: ${track.sid}`);
                    
                    // Store the agent audio track for when WebSocket connects
                    this.agentAudioTrack = track;
                    logger.info(`🎧 Agent audio track stored for future WebSocket connection`);
                    
                    // If WebSocket is already connected, start processing immediately
                    if (this.isActive && this.websocket) {
                        logger.info(`🎧 WebSocket already connected, starting audio processing now`);
                        this.setupAgentAudioStream(track);
                    } else {
                        logger.info(`🎧 WebSocket not connected yet, will start audio processing when WebSocket connects`);
                    }
                }
            });

            this.liveKitRoom.on(RoomEvent.ParticipantConnected, (participant:any) => {
                logger.info(`Participant connected: ${participant.identity}`);
            });

            this.liveKitRoom.on(RoomEvent.ParticipantDisconnected, (participant:any) => {
                logger.info(`Participant disconnected: ${participant.identity}`);
            });

            this.liveKitRoom.on(RoomEvent.Connected, () => {
                logger.info(`Connected to LiveKit room: ${this.roomName}`);
            });

            this.liveKitRoom.on(RoomEvent.Disconnected, (reason:any) => {
                logger.warn(`Disconnected from LiveKit room: ${reason}`);
                // Attempt reconnection if disconnection was unexpected
                if (this.isActive && reason !== 'CLIENT_INITIATED') {
                    logger.info(`Attempting to reconnect to LiveKit room: ${this.roomName}`);
                    setTimeout(() => {
                        if (this.isActive) {
                            this.connectToLiveKitRoom().catch(error => {
                                logger.error(`Failed to reconnect to LiveKit: ${error.message}`);
                            });
                        }
                    }, 2000);
                }
            });

            // Add connection state monitoring
            this.liveKitRoom.on(RoomEvent.Reconnecting, () => {
                logger.info(`Reconnecting to LiveKit room: ${this.roomName}`);
            });

            this.liveKitRoom.on(RoomEvent.Reconnected, () => {
                logger.info(`Reconnected to LiveKit room: ${this.roomName}`);
            });

            // Add error handling for LiveKit room
            this.liveKitRoom.on('error', (error:any) => {
                logger.error(`LiveKit room error: ${error.message}`);
            });

            // Setup audio source for publishing human speech
            await this.setupAudioPublishing();

        } catch (error:any) {
            logger.error(`Error connecting to LiveKit room: ${error.message}`);
            throw error;
        }
    }

    /**
     * Setup audio publishing pipeline for human speech from telephony provider
     */
    async setupAudioPublishing() {
        try {
            // Create audio source for Node.js
            this.audioSource = new AudioSource(LIVEKIT_SAMPLE_RATE, LIVEKIT_CHANNELS);

            // const track = LocalAudioTrack.createAudioTrack('human-audio', this.audioSource);
            const options = new TrackPublishOptions();
            options.source = TrackSource.SOURCE_MICROPHONE;

            // Create and publish audio track 
            // const audioTrack = await this.liveKitRoom.localParticipant.publishTrack(
            //     track,
            //     options
            // );

            logger.info('Audio publishing setup complete');

        } catch (error:any) {
            logger.error(`Error setting up audio publishing: ${error.message}`);
            throw error;
        }
    }

    /**
     * Setup agent audio stream processing with Worker Threads approach
     * @param {Track} track - Remote audio track from agent
     */
    setupAgentAudioStream(track:any) {
        try {
            logger.info(`🔧 Setting up agent audio receiver for track: ${track.sid}`);
            logger.info(`🔧 Track kind: ${track.kind}, Track source: ${track.source}`);
            
            // Store the track reference
            this.agentAudioTrack = track;
            
            // Use chunked processing instead of blocking loop
            this.startChunkedAudioProcessing(track);
            
        } catch (error:any) {
            logger.error(`❌ Error setting up agent audio stream: ${error.message}`);
        }
    }

    /**
     * Process audio using proper async iteration (like Python echo bot)
     * @param {Track} track - Audio track from agent
     */
    async startChunkedAudioProcessing(track:any) {
        try {
            logger.info(`🎧 Starting proper audio processing for track: ${track.sid}`);
            const stream = new AudioStream(track);
            logger.info(`🎧 AudioStream created successfully`);
            
            let frameCount = 0;
            
            // Use proper async iteration without setInterval to avoid stream locking
            const processAudio = async () => {
                try {
                    for await (const frame of stream) {
                        if (!this.isActive) {
                            logger.info(`🛑 Session inactive, stopping audio processing`);
                            break;
                        }
                        
                        frameCount++;
                        if (frameCount % 100 === 0) {
                            logger.info(`🎧 Processed ${frameCount} agent audio frames`);
                        }
                        
                        // Process frame immediately (like Python echo bot)
                        this.receiveAgentAudio(frame);
                    }
                } catch (error:any) {
                    if (this.isActive) {
                        logger.error(`❌ Error in audio processing loop: ${error.message}`);
                    }
                } finally {
                    // AudioStream in @livekit/rtc-node doesn't have close() method
                    // The stream will be cleaned up automatically when the track is removed
                    logger.info(`🎧 Audio processing completed for track: ${track.sid}`);
                }
            };
            
            // Start processing in background without awaiting (non-blocking)
            processAudio().catch(error => {
                if (this.isActive) {
                    logger.error(`❌ Audio processing failed: ${error.message}`);
                }
            });
            
        } catch (error:any) {
            logger.error(`❌ Error starting audio processing: ${error.message}`);
        }
    }

    /**
     * Receive audio FROM agent (remote track) and send TO telephony provider
     * @param {AudioFrame} frame - Remote audio track frame from agent
     */
    async receiveAgentAudio(frame:any) {
        if (!this.isActive) return;

        try {
            logger.debug(`🔊 Processing agent audio frame - size: ${frame.data.length} bytes, samples: ${frame.samplesPerChannel}, channels: ${frame.numberOfChannels}, sampleRate: ${frame.sampleRate}`);
            
            // LiveKit AudioFrame.data can be Float32Array OR Int16Array
            // We need to handle both cases properly
            let audioBuffer;

            logger.debug(`Frame data type: ${frame.data.constructor.name || 'N/A'} | ${typeof frame.data}`);
            
            if (frame.data instanceof Float32Array) {
                // Convert Float32Array [-1.0, 1.0] to Int16Array [-32768, 32767]
                const int16Samples = new Int16Array(frame.data.length);
                for (let i = 0; i < frame.data.length; i++) {
                    // Clamp and convert float to int16
                    const sample = Math.max(-1, Math.min(1, frame.data[i]));
                    int16Samples[i] = sample * 32767;
                }
                audioBuffer = Buffer.from(int16Samples.buffer);
                logger.debug(`🔊 Converted Float32Array to Int16Array: ${int16Samples.length} samples, ${audioBuffer.length} bytes`);
            } else if (frame.data instanceof Int16Array) {
                // Already Int16Array - perfect! Just convert to Buffer
                audioBuffer = Buffer.from(frame.data.buffer);
                logger.debug(`🔊 Frame data is already Int16Array: ${frame.data.length} samples, ${audioBuffer.length} bytes`);
            } else {
                // Fallback: treat as raw bytes (might be wrong format)
                audioBuffer = Buffer.from(frame.data);
                logger.warn(`⚠️ Frame data is unknown type, treating as raw bytes`);
            }
            
            logger.debug(`🔊 Audio buffer created: ${audioBuffer.length} bytes`);

            // Convert LiveKit 48k audio to 8k with simple low-pass (box) filtering
            // 1) Interpret buffer as Int16 samples
            const samples48k = new Int16Array(audioBuffer.buffer, audioBuffer.byteOffset, audioBuffer.length / 2);

            // 2) Downsample 48k → 8k with averaging over windows of 6 to reduce aliasing
            const down8k = this.downsample48kTo8kAverage(samples48k);
            logger.debug(`🔊 Downsampled to 8k: ${down8k.length} samples`);

            // 3) Queue and flush into 20ms packets (160 samples @ 8k) and send immediately
            await this.queueAndFlushExotelPackets(down8k);
        } catch (error:any) {
            logger.error(`❌ Error processing agent audio frame: ${error.message}`);
            logger.error(`❌ Frame details: ${JSON.stringify({
                dataLength: frame?.data?.length,
                dataType: frame?.data?.constructor?.name,
                samplesPerChannel: frame?.samplesPerChannel,
                numberOfChannels: frame?.numberOfChannels,
                sampleRate: frame?.sampleRate
            })}`);
        }
    }

    /**
     * Downsample 48k Int16 samples to 8k by averaging each group of 6 samples.
     * Carries leftover (<6) input samples across calls to preserve timing.
     */
    downsample48kTo8kAverage(int16Samples:any) {
        // Merge carry + current
        const merged = this.resampleCarry.length
            ? this.resampleCarry.concat(Array.from(int16Samples))
            : Array.from(int16Samples);

        const groups = Math.floor(merged.length / 6);
        const out = new Int16Array(groups);
        let inIdx = 0;
        for (let g = 0; g < groups; g++) {
            let sum = 0;
            // average 6 samples
            for (let k = 0; k < 6; k++, inIdx++) {
                sum += merged[inIdx];
            }
            // round to nearest int16
            const avg = Math.max(-32768, Math.min(32767, Math.round(sum / 6)));
            out[g] = avg;
        }

        // Save leftover (<6) samples for next call
        this.resampleCarry = merged.slice(inIdx);
        return out;
    }

    /**
     * Queue downsampled 8k Int16 samples and send as 20ms packets (160 samples @ 8k) immediately.
     * This maintains low latency and avoids timer-induced jitter/stutter.
     */
    async queueAndFlushExotelPackets(int16Samples8k:any) {
        if (!this.isActive || !this.websocket) return;

        // Append samples to queue
        if (int16Samples8k.length > 0) {
            // Push efficiently
            for (let i = 0; i < int16Samples8k.length; i++) this.exotelSampleQueue.push(int16Samples8k[i]);
        }

        // While we have at least 160 samples (20ms), send a packet
        while (this.exotelSampleQueue.length >= 160) {
            const packetSamples = this.exotelSampleQueue.splice(0, 160);
            const int16Packet = new Int16Array(packetSamples);
            const packetBuffer = Buffer.from(int16Packet.buffer);

            // Push into jitter buffer instead of sending immediately
            this.jitterBuffer.push(packetBuffer);
            // Cap jitter buffer
            if (this.jitterBuffer.length > this.maxJitterPackets) {
                // Drop oldest if over size (avoid uncontrolled growth)
                this.jitterBuffer.shift();
            }
        }

        // Kick paced sender
        this.paceSendPackets();
    }

    /**
     * Buffer audio data for smooth delivery to provider
     * @param {Buffer} audioData - Converted audio data ready for Exotel
     */
    bufferAudioForDelivery(audioData:any) {
        if (!this.isActive) return;
        
        this.audioOutputBuffer.push(audioData);
        logger.debug(`🔊 Buffered audio chunk: ${audioData.length} bytes, buffer size: ${this.audioOutputBuffer.length}`);
        
        // Prevent buffer from growing too large (max 1 second = ~100 chunks)
        if (this.audioOutputBuffer.length > 100) {
            this.audioOutputBuffer.shift(); // Remove oldest chunk
            logger.warn(`⚠️ Audio buffer overflow, dropping oldest chunk`);
        }
    }

    /**
     * Pace sending of packets from the jitter buffer with drift correction.
     * Target: 20ms per packet.
     */
    async paceSendPackets() {
        if (!this.isActive || !this.websocket) return;
        if ((this as any)._paceSending) return; // prevent re-entrancy
        (this as any)._paceSending = true;

        try {
            const nowNs = performance.now() * 1e6; // ns
            const packetDurNs = 20_000_000; // 20ms in ns

            if (this.packetSendTargetNs === 0) {
                // Initialize target slightly in the future to prebuffer
                this.packetSendTargetNs = nowNs + packetDurNs;
            }

            while (this.isActive && this.websocket && this.websocket.readyState === WebSocket.OPEN) {
                if (this.jitterBuffer.length === 0) break;

                const nowLoopNs = performance.now() * 1e6;
                const waitNs = this.packetSendTargetNs - nowLoopNs + this.packetDriftNs;
                if (waitNs > 500_000) {
                    // >0.5ms early, schedule a micro-wait via setTimeout
                    const waitMs = Math.min(10, Math.max(0, Math.round(waitNs / 1e6)));
                    await new Promise(r => setTimeout(r, waitMs));
                    continue;
                }

                // If we are late by > 5ms, skip drift forward (but do not drop packets unnecessarily)
                if (waitNs < -5_000_000) {
                    this.packetSendTargetNs = nowLoopNs; // catch up baseline
                    this.packetDriftNs = 0;
                }

                // Gentle half-duplex ducking: if human is speaking, reduce agent gain by ~50%
                let packetBuffer = this.jitterBuffer.shift();
                const humanSpeaking = Date.now() < this.humanSpeakingUntilMs;
                if (humanSpeaking) {
                    // apply simple gain 0.5
                    const int16 = new Int16Array(packetBuffer.buffer, packetBuffer.byteOffset, packetBuffer.length / 2);
                    for (let i = 0; i < int16.length; i++) int16[i] = Math.round(int16[i] * 0.5);
                    packetBuffer = Buffer.from(int16.buffer);
                }

                const ok = await this.sendAudioToProvider(packetBuffer);
                if (!ok) {
                    // push back and bail
                    this.jitterBuffer.unshift(packetBuffer);
                    break;
                }

                // Advance target for next packet
                this.packetSendTargetNs += packetDurNs;
            }
        } finally {
            (this as any)._paceSending = false;
        }
    }

    /**
     * Start timer to deliver audio at consistent intervals (matching provider expected rate)
     */
    startAudioDeliveryTimer() {
        if (this.audioDeliveryInterval) return; // Already started
        
        // Exotel expects 8kHz audio, each chunk is ~10ms of audio
        // 80 bytes = 40 samples @ 8kHz = 5ms of audio
        // Deliver every 10ms for smooth playback
        this.audioDeliveryInterval = setInterval(() => {
            this.deliverBufferedAudio();
        }, 10); // 10ms intervals
        
        logger.info(`🎧 Started audio delivery timer (10ms intervals)`);
    }

    /**
     * Deliver buffered audio to provider at consistent timing
     */
    async deliverBufferedAudio() {
        if (!this.isActive || !this.websocket || this.audioOutputBuffer.length === 0) {
            return;
        }
        
        const audioChunk = this.audioOutputBuffer.shift();
        if (audioChunk) {
            const sent = await this.sendAudioToProvider(audioChunk);
            if (sent) {
                logger.debug(`🔊 Delivered buffered audio: ${audioChunk.length} bytes, remaining: ${this.audioOutputBuffer.length}`);
            } else {
                logger.warn(`⚠️ Failed to deliver buffered audio`);
            }
        }
    }

    /**
     * Set the websocket connection for this session
     * @param {WebSocket} websocket - WebSocket connection
     */
    setWebSocket(websocket:any) {
        this.websocket = websocket;
        this.isActive = true;
        
        // If we already have an agent audio track, start processing it now
        if (this.agentAudioTrack) {
            logger.info(`🎧 WebSocket connected, starting delayed agent audio processing for track: ${this.agentAudioTrack.sid}`);
            this.setupAgentAudioStream(this.agentAudioTrack);
        }
        
        // Setup WebSocket keepalive mechanism
        this.setupWebSocketKeepalive();
        
        logger.info(`WebSocket connected for session: ${this.sessionId}`);
    }

    /**
     * Setup WebSocket keepalive to prevent Exotel disconnections
     * Using built-in WebSocket ping/pong instead of custom messages
     */
    setupWebSocketKeepalive() {
        // Use WebSocket built-in ping/pong mechanism
        this.keepaliveInterval = setInterval(() => {
            if (this.websocket && this.websocket.readyState === WebSocket.OPEN) {
                try {
                    this.websocket.ping();
                    logger.debug(`Sent WebSocket ping for session: ${this.sessionId}`);
                } catch (error:any) {
                    logger.error(`Error sending WebSocket ping: ${error.message}`);
                }
            } else {
                // Clear interval if WebSocket is not open
                if (this.keepaliveInterval) {
                    clearInterval(this.keepaliveInterval);
                    this.keepaliveInterval = null;
                }
            }
        }, 30000); // 30 seconds
    }

    /**
     * Send human speech FROM telephony provider TO LiveKit room
     * @param {Buffer} exotelAudio - Audio data from Exotel
     */
    async sendHumanAudioToLiveKit(exotelAudio:any) {
        try {
            if (!this.audioSource || !this.isActive) {
                return;
            }

            // Convert Exotel audio to LiveKit format (48k, linear upsample)
            const liveKitAudio = this.sessionUpsample8kTo48k(exotelAudio);

            // Convert to 16-bit samples for AudioFrame
            const samples = new Int16Array(liveKitAudio.buffer, liveKitAudio.byteOffset, liveKitAudio.length / 2);

            // Detect human speech energy (simple VAD) and record speaking window
            let energy = 0;
            for (let i = 0; i < samples.length; i++) energy += Math.abs(samples[i]);
            const avgEnergy = energy / (samples.length || 1);
            const now = Date.now();
            if (avgEnergy > 300) {
                // mark speaking for next 150ms
                this.humanSpeakingUntilMs = now + 150;
            }

            // Create AudioFrame and push to source
            const audioFrame = new AudioFrame(samples, LIVEKIT_SAMPLE_RATE, LIVEKIT_CHANNELS, samples.length);
            await this.audioSource.captureFrame(audioFrame);

            logger.debug(`Sent human audio to LiveKit: ${liveKitAudio.length} bytes (avgEnergy=${Math.round(avgEnergy)})`);

        } catch (error:any) {
            logger.error(`Error sending human audio to LiveKit: ${error.message}`);
        }
    }

    /**
     * Per-session 8k → 48k linear upsampler with continuity across chunks
     */
    sessionUpsample8kTo48k(exotelAudio:any) {
        try {
            const samples = new Int16Array(exotelAudio.buffer, exotelAudio.byteOffset, exotelAudio.length / 2);
            const upsampled = new Int16Array(samples.length * 6);
            let prev = this.upsamplePrevSample ?? samples[0] ?? 0;
            for (let i = 0; i < samples.length; i++) {
                const curr = samples[i];
                upsampled[i * 6] = prev;
                for (let j = 1; j < 6; j++) {
                    const t = j / 6;
                    upsampled[i * 6 + j] = Math.round(prev + (curr - prev) * t);
                }
                prev = curr;
            }
            this.upsamplePrevSample = prev;
            return Buffer.from(upsampled.buffer);
        } catch (e:any) {
            logger.error(`sessionUpsample8kTo48k error: ${e.message}`);
            return exotelAudio; // fallback
        }
    }

    /**
     * Send audio TO telephony provider via WebSocket (agent speech to human)
     * @param {Buffer} audioData - Audio data to send
     * @returns {boolean} - Success status
     */
    async sendAudioToProvider(audioData:any) {
        try {
            if (!this.isActive) {
                logger.warn(`⚠️ Cannot send audio - session ${this.sessionId} inactive`);
                return false;
            }

            if (!this.websocket) {
                logger.warn(`⚠️ Cannot send audio - no websocket for session ${this.sessionId}`);
                return false;
            }

            if (this.websocket.readyState !== WebSocket.OPEN) {
                logger.warn(`⚠️ Cannot send audio - websocket not open (state: ${this.websocket.readyState}) for session ${this.sessionId}`);
                return false;
            }

            const adapter = (this.providerAdapter && typeof this.providerAdapter.formatOutgoingAudio === 'function')
                ? this.providerAdapter
                : ExotelProvider;

            if (!adapter || typeof adapter.formatOutgoingAudio !== 'function') {
                logger.warn(`⚠️ Cannot send audio - no provider adapter for session ${this.sessionId}`);
                return false;
            }

            const message = adapter.formatOutgoingAudio(this, audioData);
            if (!message) {
                logger.warn(`⚠️ Provider adapter did not return a message (likely missing stream SID)`);
                return false;
            }

            logger.debug(`🔊 Sending audio to provider=${this.providerName}: ${audioData.length} bytes`);
            this.websocket.send(JSON.stringify(message));
            logger.debug(`🔊 Agent audio sent to provider successfully`);
            return true;

        } catch (error:any) {
            logger.error(`❌ Error sending audio to provider: ${error.message}`);
            return false;
        }
    }

    /**
     * Add received audio frame from provider (human speech) to processing
     * @param {Buffer} audioData - Audio data from Exotel
     */
    addAudioFrame(audioData:any) {
        try {
            // Directly send to LiveKit
            this.sendHumanAudioToLiveKit(audioData);
            // Human audio logs commented out
            // logger.debug(`Added human audio frame: ${audioData.length} bytes`);
        } catch (error:any) {
            // logger.error(`Error adding human audio frame: ${error.message}`);
        }
    }

    /**
     * Close the session and cleanup
     */
    async close() {
        try {
            this.isActive = false;

                    // Clear intervals
        if (this.keepaliveInterval) {
            clearInterval(this.keepaliveInterval);
            this.keepaliveInterval = null;
        }
        
        if (this.audioDeliveryInterval) {
            clearInterval(this.audioDeliveryInterval);
            this.audioDeliveryInterval = null;
            logger.info(`🎧 Stopped audio delivery timer`);
        }
        
        // Clear buffers & state
        this.audioOutputBuffer = [];
        this.jitterBuffer = [];
        this.exotelSampleQueue = [];
        this.resampleCarry = [];
        this.packetSendTargetNs = 0;
        this.packetDriftNs = 0;

            // Audio processing cleanup no longer needed (using async iteration)

            // Close audio source
            if (this.audioSource) {
                this.audioSource.close();
            }

            // Disconnect from LiveKit
            if (this.liveKitRoom) {
                await this.liveKitRoom.disconnect();
            }

            // Close WebSocket if still open
            if (this.websocket && this.websocket.readyState === WebSocket.OPEN) {
                this.websocket.close();
            }

            logger.info(`Session closed: ${this.sessionId}`);
        } catch (error:any) {
            logger.error(`Error closing session: ${error.message}`);
        }
    }

    /**
     * Update participant attributes in LiveKit room
     * @param {Object} attributes - Key-value pairs of attributes to update
     */
    async updateParticipantAttributes(attributes:any) {
        try {
            if (!this.roomServiceClient || !this.roomName || !attributes) {
                logger.warn('Cannot update participant attributes - missing required components');
                return false;
            }

            const identity = `${this.providerName}-${this.sessionId}`;
            await this.roomServiceClient.updateParticipant(this.roomName, identity, {
                attributes: Object.fromEntries(
                    Object.entries(attributes).map(([k, v]) => [k, v == null ? '' : String(v)])
                )
            });
            
            logger.info(`Updated participant attributes for ${identity}: ${JSON.stringify(attributes)}`);
            return true;
        } catch (error:any) {
            logger.error(`Failed to update participant attributes: ${error.message}`);
            return false;
        }
    }
}

// Express app setup
const app = express();
const server = require('http').createServer(app);
const wss = new WebSocket.Server({ 
    server,
    // No path restriction - handle all WebSocket connections and parse path manually
});

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

/**
 * Handle both GET and POST requests for Exotel compatibility
 */
async function createWebSocketSession(requestData:any) {
    try {
        const providerName ='exotel';
        // const agentId = requestData.agent_id || requestData.agentId || null;
        // const providerAdapter = getProvider(providerName);
        const providerAdapter = ExotelProvider;
        const agentId = null;
        // if (!providerAdapter) {
        //     throw new Error(`Unknown provider: ${providerName}`);
        // }

        let lead:any = await getOne(ScellcareLead, {"mobile_number": requestData.CallTo });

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
            // agent_id: agentId,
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

        // Create LiveKit room
        // const roomCreated = await session.createLiveKitRoom();
        // if (!roomCreated) {
        //     // Cleanup on failure
        //     activeSessions.delete(sessionId);
        //     sessions.delete(sessionId);
        //     throw new Error('Failed to create LiveKit room');
        // }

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

    } catch (error:any) {
        logger.error(`Error creating session: ${error.message}`);
        throw error;
    }
}

// API Routes

// New provider-aware route: /get-websocket-url/:provider/agent/:agentId
app.all('/get-websocket-url', async (req:any, res:any) => {
    try {
        // const { provider, agentId } = req.params;
        const payload = req.method === 'GET' ? req.query : req.body;
        // if (!agentId || agentId === 'null' || agentId === 'undefined') {
        //     return res.status(400).json({ error: 'agentId is required in path' });
        // }
        // let resolvedAgentId;
        // try {
        //     resolvedAgentId = unmaskAgentId(agentId);
        //     logger.info(`Unmasked agentId from path for provider=${provider}`);
        // } catch (e:any) {
        //     logger.warn(`Failed to unmask agentId from path: ${e.message}`);
        //     return res.status(400).json({ error: 'Invalid agentId token' });
        // }

        const requestData = {
            ...payload,
            // provider,
            // agent_id: resolvedAgentId,
        };
        const response = await createWebSocketSession(requestData);
        res.json({ url: response.websocket_url, session_id: response.session_id });
    } catch (error:any) {
        logger.error(`Error handling provider route: ${error.message}`);
        res.status(500).json({ error: `Failed to process request: ${error.message}` });
    }
});

app.get('/session/:sessionId', (req:any, res:any) => {
    const { sessionId } = req.params;
    const sessionData = sessions.get(sessionId);

    if (!sessionData) {
        return res.status(404).json({ error: 'Session not found' });
    }

    const responseData = { ...sessionData };

    // Add runtime info
    const activeSession = activeSessions.get(sessionId);
    if (activeSession) {
        responseData.is_active = activeSession.isActive;
        responseData.websocket_connected = activeSession.websocket !== null &&
            activeSession.websocket.readyState === WebSocket.OPEN;
        responseData.queue_size = activeSession.audioInputQueue.length;
        responseData.livekit_connected = activeSession.liveKitRoom !== null;
    }

    res.json(responseData);
});

app.get('/sessions', (req:any, res:any) => {
    res.json({
        total_sessions: sessions.size,
        active_sessions: activeSessions.size,
        sessions: Object.fromEntries(sessions)
    });
});

// Outbound call status callback (optional)
app.post('/exotel/callback', (req:any, res:any) => {
    try {
        logger.info(`Exotel status callback: ${JSON.stringify(req.body)}`);
        res.json({ ok: true });
    } catch (e) {
        res.status(200).end();
    }
});

app.get('/health', (req:any, res:any) => {
    res.json({
        status: 'healthy',
        total_sessions: sessions.size,
        active_sessions: activeSessions.size,
        livekit_url: LIVEKIT_URL,
        timestamp: new Date().toISOString()
    });
});

// Test endpoint to verify Exotel can reach your server
app.all('/test-exotel', (req:any, res:any) => {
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
});

// Create an outbound call via provider (agent-agnostic)
// Body: { agent_token?: string, agent_id?: string, provider?: string, to_number: string, from_number?: string, custom_fields?: object }
app.post('/outgoing-call', async (req:any, res:any) => {
    try {
        const {  to_number, from_number, custom_fields = {} } = req.body || {};
        if (!to_number) {
            return res.status(400).json({ error: 'to_number is required' });
        }

        //no

        // Resolve agent id (prefer masked token)
        // let resolvedAgentId = agent_id || null;
        // if (agent_token && !resolvedAgentId) {
        //     try {
        //         resolvedAgentId = unmaskAgentId(agent_token);
        //     } catch (e) {
        //         return res.status(400).json({ error: 'Invalid agent_token' });
        //     }
        // }
        // if (!resolvedAgentId) {
        //     return res.status(400).json({ error: 'agent_id or agent_token is required' });
        // }

        //no

        // Fetch agent metadata to drive provider selection and credentials
        // let agentMetadata = null;
        // try {
        //     const metaResp = await axios.post(process.env.METADATA_URL, { agent_id: resolvedAgentId });
        //     if (metaResp?.data?.success) {
        //         agentMetadata = metaResp.data.metadata;
        //     } else {
        //         return res.status(400).json({ error: 'Unable to resolve agent metadata' });
        //     }
        // } catch (e) {
        //     return res.status(500).json({ error: `Metadata fetch failed: ${e.message}` });
        // }


        //no 

        //env details
        // Determine provider from metadata if not provided explicitly
        // const provider = (providerBody || getProviderNameFromMetadata(agentMetadata) || 'exotel').toLowerCase();
        // const adapter = getProvider(provider);
        // if (!adapter) {
        //     return res.status(400).json({ error: `Unknown provider: ${provider}` });
        // }
        // if (!adapter.startOutboundCall) {
        //     return res.status(400).json({ error: `Provider ${provider} does not support outbound calls` });
        // }

        // const providerConfig = extractProviderConfigFromMetadata(agentMetadata, provider);
        // if (!providerConfig) {
        //     return res.status(400).json({ error: 'Missing provider configuration in agent metadata' });
        // }


        //no
        // Attach batch_info and outgoing call flag as participant attributes for upcoming join
        // const sipAttributes = {};
        
        // // Add batch info if provided
        // if (batch_info) {
        //     if (batch_info.batch_id != null) sipAttributes['sip.metadata.batch_id'] = String(batch_info.batch_id);
        //     if (batch_info.contact_id != null) sipAttributes['sip.metadata.contact_id'] = String(batch_info.contact_id);
        //     if (batch_info.session_id != null) sipAttributes['sip.metadata.session_id'] = String(batch_info.session_id);
        // }
        
        // // Mark this as an outgoing call
        // sipAttributes['sip.metadata.is_outgoing'] = 'true';
        
        // //no
        // // Add phone numbers for outgoing call
        // if (from_number) sipAttributes['sip.metadata.from'] = String(from_number);
        // if (to_number) sipAttributes['sip.metadata.to'] = String(to_number);
        
        // if (Object.keys(sipAttributes).length > 0) {
        //     setPendingAgentAttributes(resolvedAgentId, sipAttributes);
        //     logger.info(`Added outgoing call attributes for agent_id=${resolvedAgentId}: ${JSON.stringify(sipAttributes)}`);
        // }

        const result = await ExotelProvider.startOutboundCall({ to_number, from_number, custom_fields }, logger, {});
        logger.info(`Pending attribute map size: ${pendingAgentAttributes.size}`);
        logger.info(`Pending attributes keys: ${JSON.stringify(Array.from(pendingAgentAttributes.keys()))}`);
        return res.json({ success: true, provider: 'exotel', request: result.request, response: result.response });
    } catch (error:any) {
        logger.error(`/outgoing-call error: ${error.message}`);
        res.status(500).json({ error: error.message });
    }
});



// WebSocket message handler - delegates to provider adapter
async function handleWebSocketMessage(session:any, message:any) {
    try {
        const data = JSON.parse(message);
        if (!session.providerAdapter || typeof session.providerAdapter.handleIncomingMessage !== 'function') {
            logger.warn(`No provider adapter to handle message for session ${session.sessionId}`);
            return;
        }
        await session.providerAdapter.handleIncomingMessage(session, data, logger);

    } catch (error:any) {
        if (error instanceof SyntaxError) {
            logger.error(`❌ Invalid JSON from session ${session.sessionId}: ${error.message}`);
        } else {
            logger.error(`❌ Error processing message from session ${session.sessionId}: ${error.message}`);
        }
    }
}

// Simple path-based session ID extraction
function extractSessionIdFromPath(url:any) {
    // Handle paths like /audio-stream/session-id or /audio-stream/id1/id2/id3
    const pathMatch = url.match(/\/audio-stream\/([^\/\?]+)(?:\/([^\/\?]+))?(?:\/([^\/\?]+))?/);
    if (pathMatch) {
        const sessionId = pathMatch[1];
        
        logger.info(`Extracted from path - Session ID: ${sessionId}`);
        
        return { sessionId };
    }
    return null;
}

// WebSocket connection handler
wss.on('connection', (ws:any, req:any) => {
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
    ws.on('message', (message:any) => {
        logger.debug(`Received WebSocket message for session ${sessionId}: ${message.toString().substring(0, 100)}...`);
        handleWebSocketMessage(session, message.toString());
    });

    // Handle connection close
    ws.on('close', async (code:any, reason:any) => {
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
    ws.on('error', (error:any) => {
        logger.error(`WebSocket error for session ${sessionId}: ${error.message}`);
    });

    // Handle ping/pong for connection health
    ws.on('ping', (data:any) => {
        logger.debug(`Received WebSocket ping from session ${sessionId}`);
        ws.pong(data);
    });

    ws.on('pong', (data:any) => {
        logger.debug(`Received WebSocket pong from session ${sessionId}`);
    });
});

// Cleanup expired sessions
async function cleanupExpiredSessions() {
    const currentTime = new Date();
    const expiredSessions = [];

    for (const [sessionId, sessionData] of sessions.entries()) {
        try {
            const expiresAt = new Date(sessionData.expires_at);
            if (currentTime > expiresAt) {
                expiredSessions.push(sessionId);
            }
        } catch (error:any) {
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

// Periodic cleanup every 10 minutes
setInterval(cleanupExpiredSessions, 10 * 60 * 1000);

// Utility function to get session (for external use)
function getSession(sessionId:any) {
    return activeSessions.get(sessionId);
}

// Start server
const PORT = process.env.PORT || 5001;

server.listen(PORT, '0.0.0.0', () => {
    logger.info('=== Starting Exotel-LiveKit Server (Node.js Implementation - Fixed) ===');
    logger.info(`HTTP + WebSocket on port ${PORT}`);
    logger.info('Accepts both GET and POST requests for /get-websocket-url');
    logger.info('Flow: Human -> Provider -> HTTPS/WSS -> LiveKit -> Agent');
    logger.info(`Server running on http://0.0.0.0:${PORT}`);
});

// Handle process termination
process.on('SIGINT', async () => {
    logger.info('Server shutdown requested');

    // Close all active sessions
    for (const session of activeSessions.values()) {
        await session.close();
    }

    process.exit(0);
});

process.on('SIGTERM', async () => {
    logger.info('Server termination requested');

    // Close all active sessions
    for (const session of activeSessions.values()) {
        await session.close();
    }

    process.exit(0);
});

module.exports = { getSession };
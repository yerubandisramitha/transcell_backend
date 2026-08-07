/**
 * Generate greeting audio using Gemini standard API (not Live)
 * This bypasses the Gemini Live "who speaks first" limitation
 *
 * NOTE: We'll use text-based greeting since TTS requires OAuth2
 * After greeting, Gemini Live will handle all subsequent audio responses
 */

const winston = require('winston');

const logger = winston.createLogger({
    level: 'info',
    format: winston.format.combine(
        winston.format.timestamp(),
        winston.format.printf(({ timestamp, level, message }: any) => {
            return `${timestamp} - ${level.toUpperCase()} - [TTSGreeting] ${message}`;
        })
    ),
    transports: [new winston.transports.Console()]
});

export class TTSGreetingGenerator {
    private isInitialized: boolean = false;

    constructor(apiKey: string) {
        // apiKey parameter kept for interface compatibility but not used
    }

    async initialize(): Promise<void> {
        this.isInitialized = true;
        logger.info('TTS greeting generator ready (text-based)');
    }

    /**
     * Generate greeting text for a lead
     * Returns the greeting message text
     */
    async generateGreeting(leadName: string): Promise<string> {
        if (!this.isInitialized) {
            throw new Error('TTS greeting generator not initialized');
        }

        const greetingText = `Hello! Good afternoon. This is calling from Transcell Scellcare. Am I speaking with ${leadName}?`;

        logger.info(`Generated greeting text for: ${leadName}`);

        return greetingText;
    }

    async close(): Promise<void> {
        this.isInitialized = false;
        logger.info('TTS greeting generator closed');
    }
}

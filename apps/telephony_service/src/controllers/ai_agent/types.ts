// Types and interfaces for AI agent integration

export interface AIMessage {
    role: 'ai' | 'human';
    content: string;
    timestamp: Date;
}

export interface ConversationStage {
    current: 'greeting' | 'availability' | 'qualification' | 'interest-check' | 'consent' | 'completed';
    data: Record<string, any>;
}

export interface ToolCall {
    name: string;
    parameters: Record<string, any>;
    result?: any;
}

export interface AIProviderConfig {
    apiKey: string;
    model: string;
    systemPrompt: string;
}

export interface AudioChunk {
    data: Buffer;
    format: {
        sampleRate: number;
        channels: number;
        bitDepth: number;
    };
}

export interface AIProviderResponse {
    text?: string;
    audio?: Buffer;
    toolCalls?: ToolCall[];
    finished: boolean;
}

export abstract class AIProvider {
    protected config: AIProviderConfig;
    protected conversationHistory: AIMessage[];

    constructor(config: AIProviderConfig) {
        this.config = config;
        this.conversationHistory = [];
    }

    abstract initialize(): Promise<void>;
    abstract streamAudio(audioData: Buffer, isEndOfTurn?: boolean): Promise<void>;
    abstract sendText(text: string): Promise<AIProviderResponse>;
    abstract close(): Promise<void>;

    getConversationHistory(): AIMessage[] {
        return this.conversationHistory;
    }

    addMessage(message: AIMessage): void {
        this.conversationHistory.push(message);
    }
}

export interface LeadToolParams {
    lead_id: number;
}

export interface UpdateLeadDetailsParams extends LeadToolParams {
    delivery_due_date?: string;
    hospital_name?: string;
    hospital_city?: string;
}

export interface MarkCallLaterParams extends LeadToolParams {
    follow_up_date: string;
    reason: string;
}

export interface MarkNotInterestedParams extends LeadToolParams {
    reason?: string;
}

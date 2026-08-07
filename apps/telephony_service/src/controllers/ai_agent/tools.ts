// Tool definitions for AI function calling

export interface ToolDefinition {
    name: string;
    description: string;
    parameters: {
        type: string;
        properties: Record<string, any>;
        required: string[];
    };
}

export const TOOL_DEFINITIONS: ToolDefinition[] = [
    {
        name: 'update_lead_details',
        description: 'Call this tool whenever the user provides their due date or hospital information during the qualification phase.',
        parameters: {
            type: 'object',
            properties: {
                lead_id: {
                    type: 'number',
                    description: 'The ID of the lead'
                },
                delivery_due_date: {
                    type: 'string',
                    description: 'The expected delivery date (EDD). Format: YYYY-MM-DD or natural language'
                },
                hospital_name: {
                    type: 'string',
                    description: 'The name of the hospital where they plan to deliver'
                },
                hospital_city: {
                    type: 'string',
                    description: 'The city of the hospital, if mentioned'
                }
            },
            required: ['lead_id']
        }
    },
    {
        name: 'mark_wrong_number',
        description: 'Call this tool if the user says they are not the person you are looking for.',
        parameters: {
            type: 'object',
            properties: {
                lead_id: {
                    type: 'number',
                    description: 'The ID of the lead'
                }
            },
            required: ['lead_id']
        }
    },
    {
        name: 'mark_call_later',
        description: 'Call this tool if the user is busy and asks you to call back later, or if they just want the brochure but no human call right now.',
        parameters: {
            type: 'object',
            properties: {
                lead_id: {
                    type: 'number',
                    description: 'The ID of the lead'
                },
                follow_up_date: {
                    type: 'string',
                    description: 'The date/time they requested a callback. Format: YYYY-MM-DD HH:MM or natural language'
                },
                reason: {
                    type: 'string',
                    description: 'Brief context (e.g., "Busy right now, call tomorrow at 5 PM")'
                }
            },
            required: ['lead_id', 'follow_up_date', 'reason']
        }
    },
    {
        name: 'mark_lead_not_interested',
        description: 'Call this tool if the user explicitly states they are not interested in cord blood banking.',
        parameters: {
            type: 'object',
            properties: {
                lead_id: {
                    type: 'number',
                    description: 'The ID of the lead'
                },
                reason: {
                    type: 'string',
                    description: 'Why they aren\'t interested, if provided'
                }
            },
            required: ['lead_id']
        }
    },
    {
        name: 'send_offer_brochure',
        description: 'Call this tool when the user consents to receiving more information via email and WhatsApp.',
        parameters: {
            type: 'object',
            properties: {
                lead_id: {
                    type: 'number',
                    description: 'The ID of the lead'
                }
            },
            required: ['lead_id']
        }
    },
    {
        name: 'assign_to_human_telecaller',
        description: 'Call this tool when the user is highly interested and wants to speak to a human expert.',
        parameters: {
            type: 'object',
            properties: {
                lead_id: {
                    type: 'number',
                    description: 'The ID of the lead'
                }
            },
            required: ['lead_id']
        }
    }
];

// Gemini-compatible format
export function getGeminiTools() {
    return [{
        functionDeclarations: TOOL_DEFINITIONS.map(tool => ({
            name: tool.name,
            description: tool.description,
            parameters: tool.parameters
        }))
    }];
}

// Claude-compatible format
export function getClaudeTools() {
    return TOOL_DEFINITIONS.map(tool => ({
        name: tool.name,
        description: tool.description,
        input_schema: tool.parameters
    }));
}

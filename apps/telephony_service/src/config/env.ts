interface GlobalEnvConfig {
    PORT: number;
    DB_CONNECTION_STRING: string;
    JWT_SECRET: string;
    EXPIRY_TIME: string;
    SSO_ENCRYPTION_KEY: string;
    LIVEKIT_URL: string;
    LIVEKIT_API_KEY: string;
    LIVEKIT_API_SECRET: string;
    SUB_DOMAIN: string;
    ACCOUNT_SID: string;
    API_KEY: string;
    API_TOKEN: string;
    APP_ID: string;
    DEFAULT_FROM: string;
    PUBLIC_HOSTNAME: string;
    // AI Calling Configuration
    GEMINI_API_KEY: string;
    GEMINI_MODEL: string;
    // STATUS_CALLBACK: string;
    // TIME_LIMIT: number;
    // TIME_OUT: number;
    // RECORDING: boolean;

}

export let GlobalEnv: GlobalEnvConfig = {
    PORT: 3005,
    DB_CONNECTION_STRING: "mongodb://mZYsnZRt:uAhi3ddXxJy@localhost:27020/transcell_server",
    JWT_SECRET: "yNVrBBM+oAOWOEcXPFjJuvXXpUq/4XR1KuSGX/i+slF+oE/geu2uW25PXjfWS9pwjmTry3WXn7q0DH7I+vNSjw==",
    EXPIRY_TIME: "3d",
    // LIVEKIT_URL: "wss://voice-calling-mvy8r9nx.livekit.cloud",
    // LIVEKIT_API_KEY: "APIQiMzPjwyuwCt",
    // LIVEKIT_API_SECRET: "5aifQPBV6m8hHRfff2szdiaCWwl06wL3SSeT5rOIQJmH",

    //transcell livekit details
    // LIVEKIT_URL:"wss://voice-calling-o4cr141v.livekit.cloud",
    // LIVEKIT_API_KEY:"APIFJUFeQHre7BU",
    // LIVEKIT_API_SECRET:"knyRfxffgsZyYIhCdfV1uulwUObineYnFE5YU6gJS5eM",


    LIVEKIT_URL: "wss://voice-calling-o4cr141v.livekit.cloud",
    LIVEKIT_API_KEY: "APIn68PL2YzyHiN",
    LIVEKIT_API_SECRET: "w9q2pJ9MKgWbKi32xADWBaFRMrey3slIbFKoyLe4p6l",

    SSO_ENCRYPTION_KEY: "0123456789abcdxy0123456789abcdxy",
    SUB_DOMAIN: "api.exotel.com",
    ACCOUNT_SID: "transcellbiosciences1",
    API_KEY: "a01c2a6bfac729e83773d278125d45b54dca625550401e19",
    API_TOKEN: "8285b286a379e75390f555672007b6eb5687193cc70b8b43",
    APP_ID: "1112834",
    DEFAULT_FROM: "9513886363",
    PUBLIC_HOSTNAME: "35.200.139.58:3005",

    // AI Calling Configuration
    GEMINI_API_KEY: "AQ.Ab8RN6L2QdjyIq42Lh9i4gkpWU-CV8hNkxHhFvmep1rclhubig",
    GEMINI_MODEL: "models/gemini-2.5-flash-native-audio-preview-09-2025",  // Use 'live' model for audio streaming
};

export function setEnv(env_data: GlobalEnvConfig) {
    GlobalEnv = { ...GlobalEnv, ...env_data };
}
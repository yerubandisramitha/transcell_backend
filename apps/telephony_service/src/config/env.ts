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
    PUBLIC_HOSTNAME:string;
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
    LIVEKIT_URL: "wss://voice-calling-mvy8r9nx.livekit.cloud",
    LIVEKIT_API_KEY: "APIQiMzPjwyuwCt",
    LIVEKIT_API_SECRET: "5aifQPBV6m8hHRfff2szdiaCWwl06wL3SSeT5rOIQJmH",
    SSO_ENCRYPTION_KEY: "0123456789abcdxy0123456789abcdxy",
    SUB_DOMAIN: "your-sub-domain.exotel.com",
    ACCOUNT_SID: "your-account-sid",
    API_KEY: "your-api-key",
    API_TOKEN: "your-api-token",
    APP_ID: "your-app-id",
    DEFAULT_FROM: "your-default-from",
    PUBLIC_HOSTNAME: "localhost",
};

export function setEnv(env_data: GlobalEnvConfig) {
    GlobalEnv = { ...GlobalEnv, ...env_data };
}
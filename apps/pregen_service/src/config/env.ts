interface GlobalEnvConfig {
    PORT: number;
    DB_CONNECTION_STRING: string;
    JWT_SECRET: string;
    EXPIRY_TIME: string;
    SSO_ENCRYPTION_KEY: string;
}

export let GlobalEnv: GlobalEnvConfig = {
    PORT: 3003,
    DB_CONNECTION_STRING: "mongodb+srv://kamalnath_db_user:QxTAI3m8GbOcxx58@cluster0.evhwi4q.mongodb.net/transcell",
    JWT_SECRET: "yNVrBBM+oAOWOEcXPFjJuvXXpUq/4XR1KuSGX/i+slF+oE/geu2uW25PXjfWS9pwjmTry3WXn7q0DH7I+vNSjw==",
    EXPIRY_TIME: "3d",
    SSO_ENCRYPTION_KEY: "0123456789abcdxy0123456789abcdxy",
};

export function setEnv(env_data: GlobalEnvConfig) {
    GlobalEnv = { ...GlobalEnv, ...env_data };
}
interface GlobalEnvConfig {
    PORT: number;
    DB_CONNECTION_STRING: string;
    JWT_SECRET: string;
    EXPIRY_TIME: string;
    SSO_ENCRYPTION_KEY: string;
    THIRD_PARTY_API_URL: string;
    THIRD_PARTY_API_KEY: string;
    BUCKET_NAME: string;
    BUCKET_ACCESS_URL: string;
    BUCKET_CREDENTIALS: Object;
}

export let GlobalEnv: GlobalEnvConfig = {
    PORT: 3003,
    DB_CONNECTION_STRING: "mongodb://mZYsnZRt:uAhi3ddXxJy@localhost:27020/transcell_server",
    JWT_SECRET: "yNVrBBM+oAOWOEcXPFjJuvXXpUq/4XR1KuSGX/i+slF+oE/geu2uW25PXjfWS9pwjmTry3WXn7q0DH7I+vNSjw==",
    EXPIRY_TIME: "3d",
    SSO_ENCRYPTION_KEY: "0123456789abcdxy0123456789abcdxy",
    THIRD_PARTY_API_URL: "https://mcqwjpqf07.execute-api.ap-south-1.amazonaws.com/api",
    THIRD_PARTY_API_KEY: "bHMjTixQd0QMUUE_VY1zzVzjWq43hocAQcXqiheTL7c",
    BUCKET_NAME: "transcell-bucket",
    BUCKET_ACCESS_URL: "https://storage.googleapis.com/transcell-bucket/",
    BUCKET_CREDENTIALS: {
        "type": "service_account",
        "project_id": "transcell-biosciences",
        "private_key_id": "3f78e8b848d3bf9684dcfd73f6ed74612d6cfd2b",
        "private_key": "-----BEGIN PRIVATE KEY-----\nMIIEvAIBADANBgkqhkiG9w0BAQEFAASCBKYwggSiAgEAAoIBAQDpZN+BL8hoQBHf\nsqOM0ud75F3wwIo8IV39EG5wGuJ74GXmF2/mqwRAUy+vQcf8UjAn40UIXAcA17Mv\n2R1dYRpJUuTXGD2PleZgoE+N9Pb4nt+EIaaX+vfJjgWXlwCfdH3V68eEFJyRNIIi\ns6LGG5nQdBqx7PnJDXs/kmDkOxIKzVRJEbZRbwwfRyOVMXFw0HPC4mwjh5JaLLfn\n3vO/0TSR9ylOy4vq2knKAEMubKvM/gd0yTgzICsQwthxGV5uPOag9r1HTwLyFLtD\nV2WoLuAPpVCkUdvNjcRty+lzaxzEgGbrL+6iz4fHa9mtktM1mYKLqs6fqbV2AGIL\nTlIT4ZYVAgMBAAECggEAArINP/ibzjk5m58WDKw3S5lPGaOeCEsmwtbCPiqchZ68\ni1d0J0wmIx7ZOzzXJ1hedJxHPobFkLwGnN2OkJBsojH1ZHCQuwxM2iSjCcb6MgcW\nGl7cuP7UIGOy0W96hkNTqR+6F0Ufq8oMW+pxALjuSIrwVf0gXP/G9ex/kJM7Rmmk\nBgyARq9395sqTE+i2FO8tiWYwhZbsK1sOJrsp7MOETuDSBUqnwUpkY4NTf25UvHZ\npuXea8FlsnzHDxp5QxDB9Vxt3icx8P9mRcpuCACdstaX/cDbkTyoGq5gAR41rWBL\ntuqe7aVRBSeUG/y2410I/L4AQUnQ5nIVv9gWziK3jwKBgQD7jAkjq0yLm/ksGuW/\nh1OFLCnyY/ChnlEQVtaNbQTfFEJtMn5+r1KZGMiC3mmeiMNXzivBGYMnjQtV7xkV\nazFQyXv38p5wK539u4fpH4NeF0BgfSdXiD7lRKAiEej54ycTC0Z4kkzu7Hta+P1s\n/FkuUt0iPsE6zUb5chYgoP1r0wKBgQDthpJJzPKO5VgT/3EmpRJhDGKZcfZTlX/T\n7okj7CT+O+24bOqyDW+c1TKXEZmwzqwPJft8B6XKKEUs17qw3dWQL+UZFJv6PV5m\nAIVf6M911/Ygb2TJCHQyjbKQqLMCya67VSCtefyA8+aQPKRkEQdjnmAXKKNIaYyp\n3Y+j/wJNdwKBgFCdWVR4EmjvjJRI7nZKHUchlzPaOYTiIuKUod/jH1uKt5sdQpLB\nBzyPR7tBIiIvfEMIjNcuoOys9AQPQz+tAbn9SGB2/bW/FLv7PJxGgChIVVZW5aPU\nwytgqd0hVkO3O4+L3oLHiCZN3V6TS0yBNud0oO/Xor+AiA1rNZIxZeYHAoGAL6Fq\nuG3mvgzzip8Qu6UieF+ZbhfSQ5SZG5Cb4545FNpDo1YEAkx7c0G1cWHQJgprqmX9\ndjO6ZT2KEaH5B/qUFuPj1xGw7Y9c3KuCE2eGIqV576sm1MFjO7f6dNO/gfGbnmlF\nskPiBKHkPExM0twvVSSvNDWr+Jth37ZUVZiPh6UCgYB7jUPKO4puqjPabh5a8D0N\ngwOMG66dbhEJ/DNFaRTm5lsEN318yTonM23svBRRNDgKKbZ/Htc/w8bUhRfh8iGf\nS0I6WjXgd3DaXp7wTGFWQz2eKuzAPFdKDWlRWN8ofGhd+0sIT80cihexhy0bCuP/\nfKYmpLRcF8uRnWCeyNydkQ==\n-----END PRIVATE KEY-----\n",
        "client_email": "storage-iam@transcell-biosciences.iam.gserviceaccount.com",
        "client_id": "111045898765370518223",
        "auth_uri": "https://accounts.google.com/o/oauth2/auth",
        "token_uri": "https://oauth2.googleapis.com/token",
        "auth_provider_x509_cert_url": "https://www.googleapis.com/oauth2/v1/certs",
        "client_x509_cert_url": "https://www.googleapis.com/robot/v1/metadata/x509/storage-iam%40transcell-biosciences.iam.gserviceaccount.com",
        "universe_domain": "googleapis.com"
    }
};

export function setEnv(env_data: GlobalEnvConfig) {
    GlobalEnv = { ...GlobalEnv, ...env_data };
}
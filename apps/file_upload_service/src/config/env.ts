interface GlobalEnvConfig {
    PORT: number;
    DB_CONNECTION_STRING: string;
    JWT_SECRET: string;
    EXPIRY_TIME: string;
    SSO_ENCRYPTION_KEY: string;
    BUCKET_NAME: string;
    BUCKET_ACCESS_URL: string;
    BUCKET_CREDENTIALS: Object;
}

export let GlobalEnv: GlobalEnvConfig = {
    PORT: 3004,
    DB_CONNECTION_STRING: "mongodb+srv://kamalnath_db_user:QxTAI3m8GbOcxx58@cluster0.evhwi4q.mongodb.net/transcell",
    JWT_SECRET: "yNVrBBM+oAOWOEcXPFjJuvXXpUq/4XR1KuSGX/i+slF+oE/geu2uW25PXjfWS9pwjmTry3WXn7q0DH7I+vNSjw==",
    EXPIRY_TIME: "3d",
    SSO_ENCRYPTION_KEY: "0123456789abcdxy0123456789abcdxy",
    BUCKET_NAME: "adya_upload_pdf",
    BUCKET_ACCESS_URL: "https://storage.googleapis.com/adya_upload_pdf/",
    BUCKET_CREDENTIALS: {
        type: 'service_account',
        project_id: 'gothic-dreamer-357710',
        private_key_id: 'ac126e24c8db260e585ff2f2db20e9422cd60043',
        private_key:
            '-----BEGIN PRIVATE KEY-----\nMIIEvQIBADANBgkqhkiG9w0BAQEFAASCBKcwggSjAgEAAoIBAQC3/DXwMH5Ql1Zp\nFpDHFlhOyxzQvEO2JZCkVU4BxjHbp+nzY4VBTR/wCB3MicDPuK/yOTBCNpjGK4Ju\nsxxDKe51j1Wkh/1YqBN7sFLA0rPQ6sBpEFSGHmbPaAtJq26bgU7JEu15uAjN4lNm\nMVNlpOkPAefFG8YiIAYR0+qwR3oj0Y6Xs7FZytBijxHB9+GtA6WI0rqwFY6jk9dl\ntXST4gwheN519lwzVXZt6lZG5n5i5cWWyXlbV4ipRtIU9Jo48xHXacYyq6sJ/4av\nsZckTxMcOxgdBBsabCKemyMqLm6O68+Bg463ybHmBTAEtOrm1soAfOEs6p2sC8E1\n+oNUesc/AgMBAAECggEAR5Ze9mIoA/uep60cEBrlqWLmh2F5hzn+mbKHc7FGXQ1s\nvkMO6mWz85V04s0GtMxLyZfu6xSLRTBQw/n1GT0Lh7qJvEcdkI11Zz8oM9bIGJX+\n3+J2wOi7YCA/pB6MHv2lRh+TPzUYV+OkR7MRnA8aj7hSEiPIaCbFtdIbExP8tkp+\nqKPilRCag3B0ElbxGzIzG5qgKbqBcSTYVb3JeAjlIs5S68YMQMVzybQXGgMdygRC\nVXKlHTzeQ0czRxLCvOk5FrTTiZ398/VPvWPpsWqwnbpYRrZzSKP3YV/BL9ymiIAX\n8ROq63HvzBN0ZohZi4FzJ9x/5FFKI9coasU1FstugQKBgQDXs8rade4us8D3/gCt\nsrM+ekeexEkK2VYE+1l47LCS0STG1rML1dcVMtUH9MzZlX4DAgYfo57sq3rbWOJ2\nTdRkKiwFsZd/b0en+DSzYqdfiaKaWmQ6bw020GQFzfDeWL+dyI9+AY+d+GgaS4zH\nRZEcPOuddmxY4oj8Jra7atME0QKBgQDaW4LjkfM0NvzEkJMjQEY4QYZ0BY2EWxB4\nUVH97Hry/fjg8pQmQKTYLxPaKnu1dMIwmAGHGJmIbvv3O96kGjlnHy/qXQCojY3e\nctz+hxo/orWBKbhQJ2xAw5UYoCrdyHpVxYbCIj1/sGHEtPkTFjgUOyh1I0QtXUZp\nUm5O9dFPDwKBgCzI6Jo5GA3cRnl25F8sFiknrE0bherZuxFnumjwA61H/THHi/8u\nE+0T08VGH24hqrsnJWxWRX3wEJ8QMlzLxghR9Tftan4L9b27O/3uwr+ETR1tHRhA\nzGaQF+RYoOUZWheBd8F6w33SAJNNElqhaAKL54OW/eHqjvSDeTcqc8uxAoGBAIPS\nzVEv0oCKVc0hbwLQEdRykoZGt+nYxDeu+G3wr0U1WGQNbq0tR5ePzE9gaHDivT1y\n9zElA8OfJRRcG4w8nL0J0faOERCw7J4IACzVSV5zj1ob4r7ZHfx3VvKX92kPV/Oi\nHTnkS/ZjeJK1os0IE/D6yfD1ynoMnq6E6j1XH/a3AoGAZt4yXSG+frgLIGCwI23V\n/4/e4q1iOg7sjepzNdWy5gIY1LI+1bW2hghNbq62GClLt259dFwTsXXuQCekmoGw\nKj6CaZ8iCwX8Dl/aAUX/+28h4dJzKaY2dpc9uDFxwtohDOKIuKWHqaFA2By2uR8V\n9+EVppEdObqGIIYPo8JFf9A=\n-----END PRIVATE KEY-----\n',
        client_email: 'gcs-keys@gothic-dreamer-357710.iam.gserviceaccount.com',
        client_id: '113855038589735005221',
        auth_uri: 'https://accounts.google.com/o/oauth2/auth',
        token_uri: 'https://oauth2.googleapis.com/token',
        auth_provider_x509_cert_url: 'https://www.googleapis.com/oauth2/v1/certs',
        client_x509_cert_url:
            'https://www.googleapis.com/robot/v1/metadata/x509/gcs-keys%40gothic-dreamer-357710.iam.gserviceaccount.com',
        universe_domain: 'googleapis.com',
    },


};

export function setEnv(env_data: GlobalEnvConfig) {
    GlobalEnv = { ...GlobalEnv, ...env_data };
}
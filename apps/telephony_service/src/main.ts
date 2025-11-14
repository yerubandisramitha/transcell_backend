import express from 'express';
import http from 'http';
import cookieParser from "cookie-parser";
import cors from "cors";
import logger from "morgan";
import router from './router'
import { setupWebSocketServer } from './controllers/telephony/websocket_setup';

import { GlobalEnv } from './config/env'
import {  connectWithRetry } from '@transcell-backend/shared-utils';



export default async function init(app: any) {


  function customLogger(tokens: any, req: any, res: any) {
    const date = new Date().toISOString(); // Current timestamp
    const method = tokens.method(req, res); // HTTP method
    const url = tokens.url(req, res); // URL requested
    const httpVersion = "HTTP/" + req.httpVersion; // HTTP version
    const statusCode = res.statusCode; // HTTP status code

    // Construct custom log message
    return `date: ${date}, ${method} ${url} ${httpVersion} ${statusCode}`;
  }

  try {
    console.log("Telephony Application: ", GlobalEnv);


    if (GlobalEnv?.DB_CONNECTION_STRING) {
      console.log('Connecting to Database...');
      await connectWithRetry(GlobalEnv?.DB_CONNECTION_STRING);
      console.log('Database Connection Established');
    }
    app.use(cors());
    app.options("*", cors());
    app.use(cookieParser());
    app.use(express.json({ limit: "50mb" }));
    app.use(express.urlencoded({ limit: "50mb", extended: true }));
    app.use(logger(customLogger));

    app.get('/', (req: any, res: any) => {
      res.send({ message: 'Telephony Application Working fine' });
    });
    // app.get('/logs', logsAuth, live_logs);

    app.use('/api/v1/transcell/telephony', router);

    app.get("*", (req: any, res: any) => {
      res.status(404).json({
        "meta": {
          "status": false,
          "message": "page not found"
        },
        "error": {
          "name": "page not found",
          "message": "Page not found"
        }
      });
    });

    // Create HTTP server
    const server = http.createServer(app);
    
    // Setup WebSocket server on the HTTP server
    setupWebSocketServer(server);
    
    server.listen(GlobalEnv?.PORT || 3005, () => {
      console.log(`Telephony Application server listening on port : ${GlobalEnv?.PORT}`);
      console.log(`WebSocket server ready for audio streaming`);
    });
  } catch (err) {
    console.log("App Error =====>>>>", err)
    process.exit(1)
  }
};

const app = express()
init(app)
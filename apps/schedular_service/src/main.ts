import express from 'express';
import cookieParser from "cookie-parser";
import cors from "cors";
import logger from "morgan";

import { GlobalEnv } from './config/env';
import { connectWithRetry } from '@transcell-backend/shared-utils';
import { SchedulerInit, upsertSchedulars, router as schedulerRouter } from './controllers/scheduler/scheduler';

export default async function init(app: any) {
  function customLogger(tokens: any, req: any, res: any) {
    const date = new Date().toISOString(); 
    const method = tokens.method(req, res); 
    const url = tokens.url(req, res); 
    const httpVersion = "HTTP/" + req.httpVersion; 
    const statusCode = res.statusCode; 
    return `date: ${date}, ${method} ${url} ${httpVersion} ${statusCode}`;
  }

  try {
    console.log("Schedular Application: ", GlobalEnv);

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

    // Initialize the Schedulers
    await upsertSchedulars();
    SchedulerInit();

    app.get('/', (req: any, res: any) => {
      res.send({ message: 'Schedular Application Working fine' });
    });

    app.use('/api/v1/transcell/scheduler', schedulerRouter);

    app.get("*", (req: any, res: any) => {
      res.status(404).json({
        "meta": { "status": false, "message": "page not found" },
        "error": { "name": "page not found", "message": "Page not found" }
      });
    });

    app.listen(GlobalEnv?.PORT || 3004, () => {
      console.log(`Schedular Application server listening on port : ${GlobalEnv?.PORT}`);
    });
  } catch (err) {
    console.log("App Error =====>>>>", err);
    process.exit(1);
  }
};

const app = express();
init(app);

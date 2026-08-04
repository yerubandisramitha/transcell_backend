import cron from "node-cron";
import express from 'express';
import axios from "axios";
import { Storage } from "@google-cloud/storage";
import { v4 as uuidv4 } from "uuid";
import { Schedular, SchedularLog, Pregen } from "@transcell-backend/shared-utils";
import { schedulars_arr } from "./scheduler_data";
import { GlobalEnv } from "../../config/env";

const router = express.Router();

async function upsertSchedulars() {
    try {
        for (let i = 0; i < schedulars_arr.length; i++) {
            let filterQuery = { code: schedulars_arr[i].code };
            let get_resp = await Schedular.findOne(filterQuery);
            if (get_resp) {
                continue;
            }
            await Schedular.create(schedulars_arr[i]);    
        }
    }
    catch (err) {
        console.log("Error inserting schedulers =====>>>", err);
    }
}

function isScheduledTime(scheduler: any) {
    const now: any = new Date();
 
    const currentHour = now.getHours();
    const currentMinute = now.getMinutes();
    const currentDay = now.getDay(); 

    const currentTime = new Date(Date.now());
    
    if (!scheduler?.last_run_time || scheduler?.last_run_time == null) {
        return true;
    }
    else if (scheduler?.last_run_time > currentTime) {
        return true;
    }
    else {
        if (scheduler.scheduling_time.frequency_type === "MINUTE") {
            const lastRunTime = new Date(scheduler.last_run_time);
            
            if (!lastRunTime) {
                return true;
            }
            
            const nowMillis = now.getTime();
            const lastRunTimeMillis = lastRunTime.getTime();
            
            const diffInMilliseconds = nowMillis - lastRunTimeMillis;
            const diffInMinutes = diffInMilliseconds / 60000; 
            
            return diffInMinutes >= scheduler.scheduling_time.time;
        } else if (scheduler.scheduling_time.frequency_type === "HOUR") {
            const lastRunTime: any = scheduler.last_run_time;
            let date = new Date(lastRunTime);
            let hours = date.getHours();
            
            return scheduler.scheduling_time.hours.includes(currentHour) && currentHour != hours;
        } else if (scheduler.scheduling_time.frequency_type === "WEEKDAYS") {
            const lastRunTime: any = scheduler.last_run_time;
            let date = new Date(lastRunTime);
            let hours = date.getHours();

            const last_ran_date = String(date.getDate()).padStart(2, '0');
            const current_date = String(now.getDate()).padStart(2, '0');

            return scheduler.scheduling_time.weekdays.includes(currentDay) && scheduler.scheduling_time.hours.includes(currentHour) && (current_date != last_ran_date || (current_date == last_ran_date && currentHour != hours)) && currentMinute >= scheduler.scheduling_time.time;
        }

        return false;
    }
}

async function SchedulerInit() {
    try {
        console.log("=======>>> Scheduler started <<<=========");
        cron.schedule('*/5 * * * *', async () => {
            console.log("Cron Running=======>>>>");

            let filterQuery = { is_active: true };
            let schedulars_arr = await Schedular.find(filterQuery).lean();

            schedulars_arr.map(async (schedular: any) => {
                const currentTime = new Date(Date.now());
                if (schedular?.code == "GET_SAMPLE_STATUS" && isScheduledTime(schedular)) {
                    console.log("GET_SAMPLE_STATUS ------ started");
                    let update_payload = { last_run_time: currentTime };
                    let filterQuery = { _id: schedular?._id };
                    await Schedular.updateOne(filterQuery, update_payload);
                    
                    let create_log_payload = {
                        schedular_id: String(schedular?._id),
                        start_time: currentTime,
                        status: "in-progress"
                    };
                    let resp = await SchedularLog.create(create_log_payload);
                    
                    getSampleStatusRecords(String(resp._id));
                }
            });
        });
    }
    catch (err) {
        console.log("Error in SchedulerInit =========>>>>", err);
    }
}

async function getSampleStatusRecords(schedular_log_id: string) {
    try {
        console.log("Running getSampleStatusRecords job...");
        
        // 1. Fetch in-progress sample collections (where sample collection is recorded and status is not "Report Ready")
        const inProgressRecords = await Pregen.find({
            $and: [
                { "sample_collection.sample_type": { $exists: true, $ne: "" } },
                { third_party_status: { $ne: "Report Ready" } },
                { client_unique_id: { $exists: true, $ne: null } }
            ]
        }).lean();
        
        console.log(`Found ${inProgressRecords.length} records in progress.`);

        // 2. Loop through records
        for (const record of inProgressRecords) {
            try {
                const clientId = record.client_unique_id;
                const statusUrl = `${GlobalEnv.THIRD_PARTY_API_URL}/sample/status?transcell_patient_id=${clientId}`;
                
                const api_response = await axios.get(statusUrl, {
                    headers: { "x-api-key": GlobalEnv.THIRD_PARTY_API_KEY }
                });

                if (api_response.data?.success && api_response.data?.pipeline_status) {
                    const newStatus = api_response.data.pipeline_status;
                    
                    // 3. Compare & Update
                    if (record.third_party_status !== newStatus) {
                        console.log(`Updating status for ${clientId} from ${record.third_party_status} to ${newStatus}`);
                        
                        let updateData: any = {
                            third_party_status: newStatus,
                            third_party_details: api_response.data
                        };
                        
                        // 4. Report Ready trigger
                        if (newStatus === "Report Ready") {
                            console.log(`Fetching PDF Report for ${clientId}...`);
                            const reportUrl = `${GlobalEnv.THIRD_PARTY_API_URL}/sample/report?transcell_patient_id=${clientId}`;
                            const reportResp = await axios.get(reportUrl, {
                                headers: { "x-api-key": GlobalEnv.THIRD_PARTY_API_KEY }
                            });
                            
                            if (reportResp.data?.body) {
                                let base64_data = "";
                                try {
                                    const parsedBody = typeof reportResp.data.body === 'string' ? JSON.parse(reportResp.data.body) : reportResp.data.body;
                                    if (parsedBody.url) {
                                        // Fetch the actual PDF from the presigned URL
                                        const pdfBufferResp = await axios.get(parsedBody.url, { responseType: 'arraybuffer' });
                                        base64_data = Buffer.from(pdfBufferResp.data).toString('base64');
                                    }
                                } catch (e) {
                                    console.log(`Failed to parse report body for ${clientId}:`, e);
                                }

                                if (base64_data) {
                                    console.log(`Uploading PDF for ${clientId} directly to GCP...`);
                                    try {
                                        const BUCKET_NAME = `${GlobalEnv.BUCKET_NAME}`;
                                        const BUCKET_ACCESS_URL = `${GlobalEnv.BUCKET_ACCESS_URL}`;
                                        
                                        const uniqueId = uuidv4();
                                        const storage = new Storage({
                                            credentials: GlobalEnv?.BUCKET_CREDENTIALS as any,
                                        });
                                        const bucket = storage.bucket(BUCKET_NAME);
                                        const file = bucket.file(`application/pdf/pregen_report/file-${uniqueId}.pdf`);

                                        const buffer = Buffer.from(base64_data, 'base64');
                                        await file.save(buffer);

                                        const link = `${BUCKET_ACCESS_URL}application/pdf/pregen_report/file-${uniqueId}.pdf`;
                                        
                                        updateData.final_report_url = link;
                                        console.log(`Successfully uploaded report for ${clientId}: ${updateData.final_report_url}`);
                                    } catch (uploadErr: any) {
                                        console.error(`Failed to upload report for ${clientId}:`, uploadErr.message);
                                    }
                                }
                            }
                        }
                        
                        // Update the document
                        await Pregen.updateOne({ _id: record._id }, { $set: updateData });
                    }
                }
            } catch (err: any) {
                console.error(`Failed to process record ${record.client_unique_id}:`, err.message);
            }
        }
        
        const currentTime = new Date();
        const updatePayload = { status: 'completed', end_time: currentTime };
        await SchedularLog.updateOne({ _id: schedular_log_id }, updatePayload);

    } catch (err: any) {
        console.log('Error in getSampleStatusRecords ===>>>', err.message);
        
        const currentTime = new Date();
        const updatePayload = { status: 'failure', end_time: currentTime };
        await SchedularLog.updateOne({ _id: schedular_log_id }, updatePayload);
    }
}

export { SchedulerInit, upsertSchedulars, router };

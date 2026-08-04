import { Pregen } from '@transcell-backend/shared-utils';
import {
    createDocument,
    updateDocument,
    deleteDocument,
    getOne,
    listDocuments,
    getPagination,
    upsertDocument
} from '@transcell-backend/shared-utils';

import ThirdPartyService from '../third_party/service';
const thirdPartyService = new ThirdPartyService();

// import { SendEmailOrSMS } from '../../shared/utils/helpers/email_or_sms';

class PregenService {
    async create(data: any) {
        try {
            return await createDocument(Pregen, data);
        } catch (err) {
            console.log("Error ====>>>", err);
            throw err
        }
    }
    async upsert(query: any, data: any) {
        try {
            return await upsertDocument(Pregen, query, data);
        } catch (err) {
            console.log("Error ====>>>", err);
            throw err
        }
    }
    async update(query: any, data: any) {
        try {
            let old_data: any = await getOne(Pregen, query);

            if ((data?.payment_status === 'completed')) {
                const currentClientUniqueId = old_data?.client_unique_id;
                // Check if client_unique_id is null, undefined, or empty string

                if (!currentClientUniqueId || currentClientUniqueId === '' || currentClientUniqueId === null || currentClientUniqueId === undefined) {
                    const now = new Date();
                    const year = now.getFullYear();
                    const month = String(now.getMonth() + 1).padStart(2, '0');
                    const prefix = `PG-${year}-${month}-`;
                    // Escape special regex characters in prefix for MongoDB regex
                    const escapedPrefix = prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                    // Find all records with client_unique_id matching the current year-month pattern
                    // Allow any number of digits (not just 3) to handle overflow cases
                    const allRecords = await Pregen.find(
                        {
                            client_unique_id: {
                                $regex: `^${escapedPrefix}\\d+$`,
                                $options: ''
                            }
                        },
                        { client_unique_id: 1 }
                    ).lean();
                    // Extract the highest sequence number (can be any number of digits)
                    let maxSeq = 0;
                    for (const record of allRecords || []) {
                        if (record.client_unique_id && typeof record.client_unique_id === 'string') {
                            // Extract the sequence number from client_unique_id (can be any number of digits)
                            const seqStr = record.client_unique_id.split('-').pop();
                            if (seqStr && /^\d+$/.test(seqStr)) {
                                const seqNum = parseInt(seqStr, 10);
                                if (!isNaN(seqNum) && seqNum > maxSeq) {
                                    maxSeq = seqNum;
                                }
                            }
                        }
                    }
                    // Generate next sequence number
                    // If maxSeq < 1000, pad to 3 digits; otherwise use as-is (4+ digits)
                    const nextSeqNum = maxSeq + 1;
                    const nextSeq = nextSeqNum < 1000
                        ? String(nextSeqNum).padStart(3, '0')
                        : String(nextSeqNum);
                    data.client_unique_id = `${prefix}${nextSeq}`;
                }
            }

            let update_record = await updateDocument(Pregen, query, data);

            // Handle third-party API integration
            let shouldSyncPatientInfo = false;
            let isFirstTimeSampleCollection = false;

            if (update_record && update_record.client_unique_id) {
                // Condition 1: First time sample collection is being added
                const oldSampleType = old_data?.sample_collection?.sample_type;
                const newSampleType = update_record.sample_collection?.sample_type;
                
                if (newSampleType && !oldSampleType) {
                    shouldSyncPatientInfo = true;
                    isFirstTimeSampleCollection = true;
                }
                
                // Condition 2: Sample collection already exists, and demographic data is being updated
                if (!isFirstTimeSampleCollection && oldSampleType) {
                    const nameChanged = old_data.first_name !== update_record.first_name || old_data.last_name !== update_record.last_name;
                    
                    const oldDob = old_data.dob ? new Date(old_data.dob).getTime() : 0;
                    const newDob = update_record.dob ? new Date(update_record.dob).getTime() : 0;
                    const dobChanged = oldDob !== newDob;
                    
                    const genderChanged = old_data.gender !== update_record.gender;
                    const phoneChanged = old_data.mobile_number !== update_record.mobile_number;
                    const emailChanged = old_data.email !== update_record.email;
                    
                    if (nameChanged || dobChanged || genderChanged || phoneChanged || emailChanged) {
                        shouldSyncPatientInfo = true;
                    }
                }
            }

            if (shouldSyncPatientInfo) {
                try {
                    // Extract age from dob
                    const dob = update_record?.dob ? new Date(update_record.dob) : new Date();
                    const ageDifMs = Date.now() - dob.getTime();
                    const ageDate = new Date(ageDifMs);
                    const age = Math.abs(ageDate.getUTCFullYear() - 1970);

                    // 1. Construct patient payload
                    const patientPayload = {
                        transcell_patient_id: update_record.client_unique_id,
                        PName: `${update_record.first_name || ''} ${update_record.last_name || ''}`.trim(),
                        age: age,
                        gender: update_record.gender || 'Unknown',
                        phone_number: update_record.mobile_number || '',
                        email: update_record.email || '',
                        transcell_sample_collection_date: update_record.sample_collection?.collection_date_time 
                            ? new Date(update_record.sample_collection.collection_date_time).toISOString().split('T')[0]
                            : new Date().toISOString().split('T')[0],
                        test_type: update_record.sample_collection?.sample_type || 'Unknown'
                    };

                    // 2. Call postPatientInfo
                    console.log("Calling thirdPartyService.postPatientInfo with payload:", patientPayload);
                    await thirdPartyService.postPatientInfo(patientPayload);
                    
                    // 3. Call getSingleSampleStatus (only fetch initial status on first creation)
                    if (isFirstTimeSampleCollection) {
                        console.log("Calling thirdPartyService.getSingleSampleStatus for:", update_record.client_unique_id);
                        const statusRes = await thirdPartyService.getSingleSampleStatus(update_record.client_unique_id);
                        
                        if (statusRes?.success && statusRes?.pipeline_status) {
                            // 4. Save status to DB
                            const newStatus = statusRes.pipeline_status;
                            await Pregen.updateOne({ _id: update_record._id }, { 
                                $set: { 
                                    third_party_status: newStatus,
                                    third_party_details: statusRes
                                }
                            });
                            update_record.third_party_status = newStatus;
                            update_record.third_party_details = statusRes;
                            console.log("Successfully updated third_party_status to:", newStatus);
                        }
                    }

                } catch (apiError) {
                    console.error("Error updating third party APIs for patient info:", apiError);
                    // Catch and log so we don't break the main update flow
                }
            }

            //Sample Collection Notifications
            // if (old_data?.status === "Medical History" && data?.status === "Sample Collection Scheduled") {
            //     let scellcare_technical: any = await getOne(User, { "role.code": "SCELLCARE_TECHNICAL" })
            //     SendEmailOrSMS('SAMPLE_COLLECTION_SCHEDULED', 'SCELLCARE_TECHNICAL', scellcare_technical?.id, query?.id, '')

            //     SendEmailOrSMS('SAMPLE_COLLECTION_SCHEDULED', 'PREGEN', 0, query?.id, '')
            // }

            // if (old_data?.status === "Sample Collection Scheduled" && data?.status === "Report Generated") {

            //     SendEmailOrSMS('REPORT_GENERATED', 'PREGEN', 0, query?.id, '')
            // }

            return update_record
        } catch (err) {
            console.log("Error ====>>>", err);
            throw err
        }
    }
    async delete(query: any) {
        try {
            return await deleteDocument(Pregen, query);
        } catch (err) {
            console.log("Error ====>>>", err);
            throw err
        }
    }
    async get(query: any) {
        try {
            return await getOne(Pregen, query);
        } catch (err) {
            console.log("Error ====>>>", err);
            throw err
        }
    }
    async list(query: any, per_page: any, page_no: any, sort: any) {
        try {
            let pagination: any = await getPagination(Pregen, query, per_page, page_no)
            let projection: any = "-__v"
            let resp = await listDocuments(Pregen, query, per_page, page_no, sort, projection);
            return { resp, pagination }
        } catch (err) {
            console.log("Error ====>>>", err);
            throw err
        }
    }

    async checkSyncStatus(query: any) {
        try {
            let record: any = await getOne(Pregen, query);
            if (!record || !record.client_unique_id) {
                throw new Error("Record not found or missing client_unique_id");
            }
            
            const statusRes = await thirdPartyService.getSingleSampleStatus(record.client_unique_id);
            if (!statusRes?.success || !statusRes?.pipeline_status) {
                throw new Error("Failed to fetch status from Third-Party API");
            }
            
            const newStatus = statusRes.pipeline_status;
            const oldStatus = record.third_party_status || "Unknown";
            
            let reportAvailable = false;
            let reportUrl = "";
            
            if (newStatus === "Report Ready") {
                const reportRes = await thirdPartyService.getPdfReport(record.client_unique_id);
                if (reportRes?.success && reportRes?.data?.body) {
                    const parsedBody = typeof reportRes.data.body === 'string' ? JSON.parse(reportRes.data.body) : reportRes.data.body;
                    if (parsedBody.url) {
                        reportAvailable = true;
                        reportUrl = parsedBody.url;
                    }
                }
            }
            
            return {
                hasChanges: newStatus !== oldStatus,
                oldStatus,
                newStatus,
                reportAvailable,
                reportUrl,
                statusDetails: statusRes
            };
        } catch (err) {
            console.log("Error ====>>>", err);
            throw err;
        }
    }
    
    async confirmSyncStatus(query: any, checkData: any) {
        try {
            let record: any = await getOne(Pregen, query);
            if (!record) throw new Error("Record not found");
            
            const updateData: any = {
                third_party_status: checkData.newStatus,
                third_party_details: checkData.statusDetails,
                updatedAt: new Date()
            };
            
            if (checkData.reportAvailable && checkData.reportUrl) {
                // Import dynamically to avoid top-level issues if packages are missing
                const axios = require('axios');
                const { Storage } = require('@google-cloud/storage');
                const { v4: uuidv4 } = require('uuid');
                const { GlobalEnv } = require('../../config/env');

                const pdfBufferResp = await axios.get(checkData.reportUrl, { responseType: 'arraybuffer' });
                const base64_data = Buffer.from(pdfBufferResp.data).toString('base64');
                
                const BUCKET_NAME = `${GlobalEnv.BUCKET_NAME}`;
                const BUCKET_ACCESS_URL = `${GlobalEnv.BUCKET_ACCESS_URL}`;
                
                const uniqueId = uuidv4();
                const storage = new Storage({
                    credentials: GlobalEnv?.BUCKET_CREDENTIALS,
                });
                const bucket = storage.bucket(BUCKET_NAME);
                const file = bucket.file(`application/pdf/pregen_report/file-${uniqueId}.pdf`);

                const buffer = Buffer.from(base64_data, 'base64');
                await file.save(buffer);

                const link = `${BUCKET_ACCESS_URL}application/pdf/pregen_report/file-${uniqueId}.pdf`;
                updateData.final_report_url = link;
                updateData.status = "Report Generated";
                updateData.enrollment_step = "report-generated";
            }
            
            let updated_record = await updateDocument(Pregen, query, updateData);
            return updated_record;
        } catch (err) {
            console.log("Error ====>>>", err);
            throw err;
        }
    }
}

export default PregenService

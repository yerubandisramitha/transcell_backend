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
}

export default PregenService

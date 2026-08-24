import { Transvidan, Payout } from '@transcell-backend/shared-utils';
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

class TransvidanService {
    async create(data: any) {
        try {
            return await createDocument(Transvidan, data);
        } catch (err) {
            console.log("Error ====>>>", err);
            throw err
        }
    }
    async upsert(query: any, data: any) {
        try {
            return await upsertDocument(Transvidan, query, data);
        } catch (err) {
            console.log("Error ====>>>", err);
            throw err
        }
    }
    async update(query: any, data: any, user_id?: any, user_role?: any) {
        try {
            let old_data: any = await getOne(Transvidan, query);

            if (['PAID', 'PARTIALLY_PAID', 'PAYMENT_PENDING'].includes(data?.payment_status)) {
                const currentClientUniqueId = old_data?.client_unique_id;

                // Check if client_unique_id is null, undefined, or empty string
                if (!currentClientUniqueId || currentClientUniqueId === '' || currentClientUniqueId === null || currentClientUniqueId === undefined) {
                    const now = new Date();
                    const year = now.getFullYear();
                    const month = String(now.getMonth() + 1).padStart(2, '0');
                    const prefix = `PB-${year}-${month}-`;         
                    // Escape special regex characters in prefix for MongoDB regex
                    const escapedPrefix = prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');                  
                    // Find all records with client_unique_id matching the current year-month pattern
                    // Allow any number of digits (not just 3) to handle overflow cases
                    const allRecords = await Transvidan.find(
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
            let update_record = await updateDocument(Transvidan, query, data);

            if (['PAID', 'PARTIALLY_PAID'].includes(data?.payment_status)) {
                // Extract payment details from the latest entry in history if available (for subsequent payments)
                const latestPayment = Array.isArray(data.payment_history) && data.payment_history.length > 0 
                    ? data.payment_history[data.payment_history.length - 1] 
                    : null;

                let payout_payload = {
                    payment_transaction_id: latestPayment?.transaction_id || data?.payment_transaction_id || '-',
                    payment_date: latestPayment?.transaction_datetime || data?.payment_transaction_datetime,
                    amount: (latestPayment?.amount || data?.payment_final_amount || 0) * 100,
                    client_unique_id: data?.client_unique_id || old_data?.client_unique_id,
                    payment_status: 'PAID',
                    payment_type: latestPayment?.payment_mode || data?.payment_mode,
                    remarks:latestPayment?.cash_remarks || '',
                    created_by_id: user_id,
                    created_by_role: user_role,
                    category: 'TRANSVIDHAN',
                }
                await createDocument(Payout, payout_payload);
            }



            //Sample Collection Notifications
            // if(data?.status === "payment-completed"){
            //     let accountant:any = await getOne(User,{"role.code":"ACCOUNTS"})
            //     SendEmailOrSMS('PAYMENT_PAID','ACCOUNTS',accountant?.id,query?.id,'')

            //     SendEmailOrSMS('CLIENT_PAYMENT_PAID','TRANSVIDHAN',0,query?.id,'')
            // }

            // if(old_data?.status === "Sample Collection Scheduled" && data?.status === "Report Generated"){
            //     SendEmailOrSMS('REPORT_GENERATED','PREGEN',0,query?.id,'')
            // }

            return update_record
        } catch (err) {
            console.log("Error ====>>>", err);
            throw err
        }
    }
    async delete(query: any) {
        try {
            return await deleteDocument(Transvidan, query);
        } catch (err) {
            console.log("Error ====>>>", err);
            throw err
        }
    }
    async get(query: any) {
        try {
            return await getOne(Transvidan, query);
        } catch (err) {
            console.log("Error ====>>>", err);
            throw err
        }
    }
    async list(query: any, per_page: any, page_no: any, sort: any) {
        try {
            let pagination = await getPagination(Transvidan, query, per_page, page_no)
            let projection: any = "-__v"
            let resp = await listDocuments(Transvidan, query, per_page, page_no, sort, projection);
            return { resp, pagination }
        } catch (err) {
            console.log("Error ====>>>", err);
            throw err
        }
    }
}

export default TransvidanService

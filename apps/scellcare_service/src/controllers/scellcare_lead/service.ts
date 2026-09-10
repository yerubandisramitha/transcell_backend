
import {SalesExecutive, ScellcareLead,User, Payout} from '@transcell-backend/shared-utils';
import {
    createDocument,
    updateDocument,
    deleteDocument,
    getOne,
    listDocuments,
    getPagination,
    upsertDocument
} from '@transcell-backend/shared-utils';

import { SendEmailOrSMS } from '../../shared/utils/helpers/email_or_sms';

class ScellcareLeadService {
    async create(data: any) {
        try {
            return await createDocument(ScellcareLead, data);
        } catch (err) {
            console.log("Error ====>>>", err);
            throw err
        }
    }
    async upsert(query: any, data: any) {
        try {
            return await upsertDocument(ScellcareLead, query, data);
        } catch (err) {
            console.log("Error ====>>>", err);
            throw err
        }
    }
    async update(query: any, data: any, token_user_id?: any, token_user_role?: any) {
        try {
            let old_record:any = await getOne(ScellcareLead, query);

            // Generate client_unique_id only when update payload has
            // payment_type as PAY_LATER or payment_status as PAID / PARTIALLY_PAID.
            const effectivePaymentType = data?.payment_type;
            const effectivePaymentStatus = data?.payment_status;
            if (
                effectivePaymentType === "PAY_LATER" ||
                effectivePaymentStatus === "PAID" ||
                effectivePaymentStatus === "PARTIALLY_PAID" ||
                effectivePaymentStatus === "PAID_VIA_EMI"
            ) {
                const currentClientUniqueId = old_record?.client_unique_id;
                // Check if client_unique_id is null, undefined, or empty string
                if (!currentClientUniqueId || currentClientUniqueId === '' || currentClientUniqueId === null || currentClientUniqueId === undefined) {
                    const now = new Date();
                    const year = now.getFullYear();
                    const month = String(now.getMonth() + 1).padStart(2, '0');
                    const prefix = `CB-${year}-${month}-`;         
                    // Escape special regex characters in prefix for MongoDB regex
                    const escapedPrefix = prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');                  
                    // Find all records with client_unique_id matching the current year-month pattern
                    // Allow any number of digits (not just 3) to handle overflow cases
                    const allRecords = await ScellcareLead.find(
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
            let update_record = await updateDocument(ScellcareLead, query, data);

            const resolvedLead = update_record || old_record || {};
            const payoutLeadUniqueId = resolvedLead?.lead_unique_id || old_record?.lead_unique_id || data?.lead_unique_id;
            const payoutClientUniqueId = resolvedLead?.client_unique_id || old_record?.client_unique_id || data?.client_unique_id;

            // if (data?.client_unique_id) {
            //     await Payout.updateMany(
            //         { lead_unique_id: payoutLeadUniqueId },
            //         { $set: { client_unique_id: data.client_unique_id } }
            //     );
            // }

            const payoutCreatedById = token_user_id;
            const payoutCreatedByRole = token_user_role;

            const createPayoutFromPaymentDetails = async (paymentDetails: any, payment_stage: string) => {
                if (!paymentDetails?.payment_amount || Number(paymentDetails?.payment_amount) <= 0) return;
                const payout_payload = {
                    payment_transaction_id: paymentDetails?.payment_transaction_id || '-',
                    payment_date: paymentDetails?.payment_transaction_datetime,
                    amount: Number(paymentDetails?.payment_amount) * 100,
                    client_unique_id: payoutClientUniqueId,
                    user_unique_id: payoutLeadUniqueId,
                    payment_status: 'PAID',
                    payment_type: paymentDetails?.payment_mode,
                    payment_receipt_link: paymentDetails?.payment_receipt_link || '',
                    created_by_id: payoutCreatedById,
                    created_by_role: payoutCreatedByRole,
                    payment_stage,
                    category: 'SCELLCARE',
                };
                await createDocument(Payout, payout_payload);
            };

            const createPayoutFromEmiDetails = async (emiDetails: any) => {
                if (!emiDetails?.amount || Number(emiDetails?.amount) <= 0) return;
                const payout_payload = {
                    payment_transaction_id: emiDetails?.loan_id || '-',
                    payment_date: emiDetails?.date,
                    amount: Number(emiDetails?.amount) * 100,
                    client_unique_id: payoutClientUniqueId,
                    user_unique_id: payoutLeadUniqueId,
                    payment_status: 'PAID',
                    payment_type: 'EMI',
                    created_by_id: payoutCreatedById,
                    created_by_role: payoutCreatedByRole,
                    payment_stage: 'EMI',
                    category: 'SCELLCARE',
                };
                await createDocument(Payout, payout_payload);
            };

            await createPayoutFromPaymentDetails(data?.initial_payment_details, 'INITIAL_PAYMENT');
            await createPayoutFromPaymentDetails(data?.doctor_collection_charge_payment_details, 'DOCTOR_COLLECTION_CHARGE');
            await createPayoutFromEmiDetails(data?.emi_payment_details);

            // let sales_head:any = await getOne(User,{"role.code":"SALES_HEAD"})
            // SendEmailOrSMS('SALES_HEAD_APPROVAL_REQUEST','SALES_HEAD',sales_head?.id,query?.id,0,'')

            // SendEmailOrSMS('SALES_HEAD_APPROVAL','SCELLCARE_LEAD',0,query?.id,0,'')

            // SendEmailOrSMS('SALES_HEAD_APPROVAL_REJECTED','SCELLCARE_LEAD',0,query?.id,0,'')

                // SendEmailOrSMS('PARAMEDIC_ASSIGNMENT','PARAMEDIC',0,query?.id,0,'')

                // SendEmailOrSMS('CLIENT_PARAMEDIC_ASSIGNMENT','SCELLCARE_LEAD',0,query?.id,0,'')


                // let scellcare_technical:any = await getOne(User,{"role.code":"SCELLCARE_TECHNICAL"})

                // SendEmailOrSMS('SAMPLE_COLLECTION_SCHEDULED','SALES_HEAD',sales_head?.id,query?.id,0,'')             
                // SendEmailOrSMS('SAMPLE_COLLECTION_SCHEDULED','SCELLCARE_TECHNICAL',scellcare_technical?.id,query?.id,0,'')

                // SendEmailOrSMS('CLIENT_SAMPLE_COLLECTION_SCHEDULED','SCELLCARE_LEAD',0,query?.id,0,'')

                // SendEmailOrSMS('REPORT_GENERATED','SALES_HEAD',sales_head?.id,query?.id,0,'')
                // SendEmailOrSMS('CLIENT_REPORT_GENERATED','SCELLCARE_LEAD',0,query?.id,0,'')


            // Welcome Notifications =============>
            if(data?.client_status == "accepted"){
                SendEmailOrSMS('WELCOME_SCELLCARE', 'SCELLCARE_LEAD', 0, query?.id, 0, 0, '')
            }

            // appointment Notifications =============>
            if(
                old_record?.status === "new" &&
                data?.status === "Sales Engagement" &&
                data?.lead_status === "interested" &&
                data?.appointment_date != "" &&
                data?.appointment_date != null &&
                data?.appointment_date != undefined
            ){
                SendEmailOrSMS('SCHEDULE_APPOINTMENT_CLIENT', 'SCELLCARE_LEAD', 0, query?.id, 0, 0, '')
                let sales_executive:any = await getOne(SalesExecutive,{id:data?.assigned_sales_executive})
                if(sales_executive){
                    SendEmailOrSMS('SCHEDULE_APPOINTMENT_SALES_EXECUTIVE', 'ADMIN_SALES_EXECUTIVE', sales_executive?.id, query?.id, 0, 0, '')
                }

            }

            // Package approval Notifications =============>

            if(data?.amount_approval_status == 'PENDING'){
                let sales_head:any = await getOne(User,{"role.code":"SALES_HEAD"})
                SendEmailOrSMS('SALES_HEAD_APPROVAL_REQUEST','SALES_HEAD',sales_head?.id,query?.id,0, 0, '')
            }else if(data?.amount_approval_status == 'APPROVED'){
                SendEmailOrSMS('SALES_HEAD_APPROVAL','SCELLCARE_LEAD',0,query?.id,0, 0, '')
            }else if(data?.amount_approval_status == 'REJECTED'){
                SendEmailOrSMS('SALES_HEAD_APPROVAL_REJECTED','SCELLCARE_LEAD',0,query?.id,0, 0, '')
            }

            // Paramedic Notifications =============>
            if(old_record?.status == "Paramedic Assignment" && data?.status == "Sample Collection"){ 
                // Only sms or email no internal notification
                SendEmailOrSMS('PARAMEDIC_ASSIGNMENT','PARAMEDIC',0,query?.id,0, 0, '')

                SendEmailOrSMS('CLIENT_PARAMEDIC_ASSIGNMENT','SCELLCARE_LEAD',0,query?.id,0, 0, '')
            }


            if(old_record?.status == "Sample Collection" && data?.status == "Technical Processing"){

                let sales_head:any = await getOne(User,{"role.code":"SALES_HEAD"})
                let scellcare_technical:any = await getOne(User,{"role.code":"SCELLCARE_TECHNICAL"})

                SendEmailOrSMS('SAMPLE_COLLECTION_SCHEDULED','SALES_HEAD',sales_head?.id,query?.id,0, 0, '')             
                SendEmailOrSMS('SAMPLE_COLLECTION_SCHEDULED','SCELLCARE_TECHNICAL',scellcare_technical?.id,query?.id,0, 0, '')

                SendEmailOrSMS('CLIENT_SAMPLE_COLLECTION_SCHEDULED','SCELLCARE_LEAD',0,query?.id,0, 0, '')
            }

            console.log("data?.status", data?.status, "data?.report_file_url", data?.technical_report_link, "old_record?.report_file_url", old_record?.technical_report_link, "old_record?.payment_status", old_record?.payment_status)
            if(data?.status == "Generated PDF" && data?.technical_report_link !=="" && data?.technical_report_link !== old_record?.technical_report_link){
                let sales_head:any = await getOne(User,{"role.code":"SALES_HEAD"})
                SendEmailOrSMS('REPORT_GENERATED','SALES_HEAD',sales_head?.id,query?.id,0, 0, '')
                
                if(old_record?.payment_status == "PAID"){
                    SendEmailOrSMS('CLIENT_REPORT_GENERATED','SCELLCARE_LEAD',0,query?.id,0, 0, '')
                }
            }

            const isReportAlreadyGenerated =
                old_record?.status == "Generated PDF" &&
                old_record?.technical_report_link !== "";

            const isPaymentJustCompleted =
                (old_record?.payment_status != "PAID" && data?.payment_status == "PAID") ||
                (old_record?.remaining_amount != 0 && data?.remaining_amount == 0);

            if (isReportAlreadyGenerated && isPaymentJustCompleted) {
                SendEmailOrSMS('CLIENT_REPORT_GENERATED','SCELLCARE_LEAD',0,query?.id,0, 0, '')
            }
            return update_record;
        } catch (err) {
            console.log("Error ====>>>", err);
            throw err
        }
    }

    async clientUpdate(query: any, data: any) {
        try {
            return await updateDocument(ScellcareLead, query, data);
        } catch (err) {
            console.log("Error ====>>>", err);
            throw err
        }
    }

    async delete(query: any) {
        try {
            return await deleteDocument(ScellcareLead, query);
        } catch (err) {
            console.log("Error ====>>>", err);
            throw err
        }
    }
    async get(query: any) {
        try {
            return await getOne(ScellcareLead, query);
        } catch (err) {
            console.log("Error ====>>>", err);
            throw err
        }
    }

    async getUser(query: any) {
        try {
            return await getOne(User, query);
        } catch (err) {
            console.log("Error ====>>>", err);
            throw err
        }
    }

    async list(query: any, per_page: any, page_no: any, sort: any) {
        try {
            let pagination:any = await getPagination(ScellcareLead, query, per_page, page_no)
            let projection: any = "-__v"
            let resp = await listDocuments(ScellcareLead, query, per_page, page_no, sort, projection);
            return { resp, pagination }
        } catch (err) {
            console.log("Error ====>>>", err);
            throw err
        }
    }
}

export default ScellcareLeadService



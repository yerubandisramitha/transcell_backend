
import {ScellcareLead,User} from '@transcell-backend/shared-utils';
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
    async update(query: any, data: any) {
        try {
            console.log("Updating ScellcareLead with data:", data);
            let update_record = await updateDocument(ScellcareLead, query, data);
            console.log("Update completed, result:", update_record);
            if(data?.amount_approval_status == 'PENDING'){
              let sales_head:any = await getOne(User,{"role.code":"SALES_HEAD"})
              SendEmailOrSMS('SALES_HEAD_APPROVAL_REQUEST','SALES_HEAD',sales_head?.id,query?.id,'')
            }else if(data?.amount_approval_status == 'APPROVED'){
                SendEmailOrSMS('SALES_HEAD_APPROVAL','SCELLCARE_LEAD',0,query?.id,'')
            }else if(data?.amount_approval_status == 'REJECTED'){

            }
            return update_record;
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
            let projection: any = "-__v -_id"
            let resp = await listDocuments(ScellcareLead, query, per_page, page_no, sort, projection);
            return { resp, pagination }
        } catch (err) {
            console.log("Error ====>>>", err);
            throw err
        }
    }
}

export default ScellcareLeadService



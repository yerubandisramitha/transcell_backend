import {Payout} from '@transcell-backend/shared-utils';
import {
    createDocument,
    updateDocument,
    deleteDocument,
    getOne,
    listDocuments,
    getPagination,
    upsertDocument
} from '@transcell-backend/shared-utils';

class PayoutService {
    async create(data: any) {
        try {
            return await createDocument(Payout, data);
        } catch (err) {
            console.log("Error ====>>>", err);
            throw err
        }
    }
    async upsert(query: any, data: any) {
        try {
            return await upsertDocument(Payout, query, data);
        } catch (err) {
            console.log("Error ====>>>", err);
            throw err
        }
    }
    async update(query: any, data: any) {
        try {
            return await updateDocument(Payout, query, data);
        } catch (err) {
            console.log("Error ====>>>", err);
            throw err
        }
    }
    async delete(query: any) {
        try {
            return await deleteDocument(Payout, query);
        } catch (err) {
            console.log("Error ====>>>", err);
            throw err
        }
    }
    async get(query: any) {
        try {
            return await getOne(Payout, query);
        } catch (err) {
            console.log("Error ====>>>", err);
            throw err
        }
    }
    async list(query: any, per_page: any, page_no: any, sort: any) {
        try {
            console.log("Query in service:", query);
            let pagination = await getPagination(Payout, query, per_page, page_no)
            let projection: any = "-__v -_id"
            let resp = await listDocuments(Payout, query, per_page, page_no, sort, projection);
            return { resp, pagination }
        } catch (err) {
            console.log("Error ====>>>", err);
            throw err
        }
    }
}

export default PayoutService;



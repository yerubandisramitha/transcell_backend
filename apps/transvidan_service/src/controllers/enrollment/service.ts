import { TransvidhanEnrollment, createDocument, updateDocument, deleteDocument, getOne, listDocuments, getPagination, upsertDocument } from '@transcell-backend/shared-utils';

class EnrollmentService {
    async create(data: any) {
        try {
            return await createDocument(TransvidhanEnrollment, data);
        } catch (err) {
            console.log("Error ====>>>", err);
            throw err
        }
    }
    async upsert(query: any, data: any) {
        try {
            return await upsertDocument(TransvidhanEnrollment, query, data);
        } catch (err) {
            console.log("Error ====>>>", err);
            throw err
        }
    }
    async update(query: any, data: any, user_id: any) {
        try {
            let update_record = await updateDocument(TransvidhanEnrollment, query, data);
            return update_record
        } catch (err) {
            console.log("Error ====>>>", err);
            throw err
        }
    }
    async delete(query: any) {
        try {
            return await deleteDocument(TransvidhanEnrollment, query);
        } catch (err) {
            console.log("Error ====>>>", err);
            throw err
        }
    }
    async get(query: any) {
        try {
            return await getOne(TransvidhanEnrollment, query);
        } catch (err) {
            console.log("Error ====>>>", err);
            throw err
        }
    }
    async list(query: any, per_page: any, page_no: any, sort: any) {
        try {
            let pagination = await getPagination(TransvidhanEnrollment, query, per_page, page_no)
            let projection: any = "-__v"
            let resp = await listDocuments(TransvidhanEnrollment, query, per_page, page_no, sort, projection);
            return { resp, pagination }
        } catch (err) {
            console.log("Error ====>>>", err);
            throw err
        }
    }
}

export default EnrollmentService;

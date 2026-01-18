
import {NotificationTemplate} from '@transcell-backend/shared-utils';
import {
    createDocument,
    updateDocument,
    deleteDocument,
    getOne,
    listDocuments,
    getPagination,
    upsertDocument,
    updateMany
} from '@transcell-backend/shared-utils';

class NotificationTemplateService {
    async create(data: any) {
        try {
            return await createDocument(NotificationTemplate, data);
        } catch (err) {
            console.log("Error ====>>>", err);
            throw err
        }
    }
    async upsert(query: any, data: any) {
        try {
            return await upsertDocument(NotificationTemplate, query, data);
        } catch (err) {
            console.log("Error ====>>>", err);
            throw err
        }
    }
    async update(query: any, data: any) {
        try {
            return await updateDocument(NotificationTemplate, query, data);
        } catch (err) {
            console.log("Error ====>>>", err);
            throw err
        }
    }
    async delete(query: any) {
        try {
            return await deleteDocument(NotificationTemplate, query);
        } catch (err) {
            console.log("Error ====>>>", err);
            throw err
        }
    }
    async get(query: any) {
        try {
            return await getOne(NotificationTemplate, query);
        } catch (err) {
            console.log("Error ====>>>", err);
            throw err
        }
    }
    async list(query: any, per_page: any, page_no: any, sort: any) {
        try {
            let pagination = await getPagination(NotificationTemplate, query, per_page, page_no)
            let projection: any = "-__v -_id"
            let resp = await listDocuments(NotificationTemplate, query, per_page, page_no, sort, projection);
            return { resp, pagination }
        } catch (err) {
            console.log("Error ====>>>", err);
            throw err
        }
    }
    async markAsRead(query: any) {
        try {
            return await updateMany(NotificationTemplate, query, { read_message: true });
        } catch (err) {
            console.log("Error ====>>>", err);
            throw err
        }
    }
}

export default NotificationTemplateService



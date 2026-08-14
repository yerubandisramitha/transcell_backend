import {User,ScellcareLead,OTP, Pregen, TransvidhanHospital} from '@transcell-backend/shared-utils';

import {
    createDocument,
    updateDocument,
    deleteDocument,
    getOne,
    listDocuments,
    getPagination,
    upsertDocument,
    SalesExecutive,
} from '@transcell-backend/shared-utils';

class LookupCodeService {
    async create(data: any) {
        try {
            return await createDocument(User, data);
        } catch (err) {
            console.log("Error ====>>>", err);
            throw err
        }
    }
    async upsert(query: any, data: any) {
        try {
            return await upsertDocument(User, query, data);
        } catch (err) {
            console.log("Error ====>>>", err);
            throw err
        }
    }
    async update(query: any, data: any) {
        try {
            return await updateDocument(User, query, data);
        } catch (err) {
            console.log("Error ====>>>", err);
            throw err
        }
    }
    async delete(query: any) {
        try {
            return await deleteDocument(User, query);
        } catch (err) {
            console.log("Error ====>>>", err);
            throw err
        }
    }
    async get(query: any) {
        try {
            return await getOne(User, query);
        } catch (err) {
            console.log("Error ====>>>", err);
            throw err
        }
    }
    async list(query: any, per_page: any, page_no: any, sort: any) {
        try {
            let pagination = await getPagination(User, query, per_page, page_no)
            let projection: any = "-__v -_id"
            let resp = await listDocuments(User, query, per_page, page_no, sort, projection);
            return { resp, pagination }
        } catch (err) {
            console.log("Error ====>>>", err);
            throw err
        }
    }

    async getScellcareLead(query: any) {
        try {
            return await getOne(ScellcareLead, query);
        } catch (err) {
            console.log("Error ====>>>", err);
            throw err
        }
    }

    async getPregen(query: any) {
        try {
            return await getOne(Pregen, query);
        } catch (err) {
            console.log("Error ====>>>", err);
            throw err
        }
    }

    async getSalesExecutive(query: any) {
      try {
        return await getOne(SalesExecutive,query);
      } catch (error) {
        throw error;
      }
    }

    async getTransvidhanHospital(query: any) {
        try {
            return await getOne(TransvidhanHospital, query);
        } catch (err) {
            console.log("Error ====>>>", err);
            throw err
        }
    }

    async createOTP(data: any) {
        try {
            return await createDocument(OTP, data);
        } catch (err) {
            console.log("Error creating OTP ====>>>", err);
            throw err
        }
    }

    async getOTP(query: any) {
        try {
            return await getOne(OTP, query);
        } catch (err) {
            console.log("Error getting OTP ====>>>", err);
            throw err
        }
    }

    async updateOTP(query: any, data: any) {
        try {
            return await updateDocument(OTP, query, data);
        } catch (err) {
            console.log("Error updating OTP ====>>>", err);
            throw err
        }
    }

    async updateProfile(userEmail: any, data: any) {
        try {
            return await updateDocument(User, { email: userEmail }, data);
        } catch (err) {
            console.log("Error updating profile ====>>>", err);
            throw err
        }
    }

    async checkUsernameExists(user_name: string, excludeEmail?: string) {
        try {
            const query: any = { user_name: user_name };
            if (excludeEmail) {
                query.email = { $ne: excludeEmail };
            }
            const existingUser = await getOne(User, query);
            return !!existingUser;
        } catch (err) {
            console.log("Error checking username exists ====>>>", err);
            throw err
        }
    }
}

export default LookupCodeService

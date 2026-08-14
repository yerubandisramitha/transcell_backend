import Service from "./service";
const newService = new Service()
import { apiResponse, JsonWebToken, TransvidhanEnrollment, Transvidan, MesenCollection, ProcedureCollection, User, TransvidhanHospital, getOne, createDocument } from "@transcell-backend/shared-utils";
const jsonWebToken = new JsonWebToken();
import { SendEmailOrSMS } from '../../shared/utils/helpers/email_or_sms';

class Handler {

    async create(req: any, res: any, next: any) {
        try {
            let { body, headers } = req;
            let decoded = await jsonWebToken.verify((headers.authorization).split(" ")[1]);

            const orConditions: any[] = [];
            if (body?.email && String(body.email).trim() !== '') {
                orConditions.push({ email: body.email });
            }
            if (body?.mobile_number && String(body.mobile_number).trim() !== '') {
                orConditions.push({ mobile_number: body.mobile_number });
            }

            // Only check for duplicates if at least one identifier is provided
            let user_resp = null;
            if (orConditions.length > 0) {
                let user_query = { $or: orConditions };
                user_resp = await newService.get(user_query);
            }
            if (user_resp) {
                return res.status(404).json(apiResponse.FAILURE_RESP({}, {
                    name: "User Already Exists",
                    message: `User Already Exists`
                }, "User Already Exists"))
            }
            let decoded_role: any = (typeof decoded.role === 'string') ? decoded.role : decoded.role?.code;

            body.created_by_id = decoded.ID;
            body.created_by_role = decoded_role;
            body.source = body.source || 'portal';
            body.status = body.status || 'patient-enrollment';
            body.createdAt = new Date();

            if (!body.transvidan_unique_id) {
                const now = new Date();
                const year = now.getFullYear();
                const month = String(now.getMonth() + 1).padStart(2, '0');
                const prefix = `E-${year}-${month}-`;         
                const escapedPrefix = prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');                  
                const allRecords = await TransvidhanEnrollment.find(
                    { 
                        transvidan_unique_id: { 
                            $regex: `^${escapedPrefix}\\d+$`,
                            $options: ''
                        }
                    },
                    { transvidan_unique_id: 1 }
                ).lean();   
                let maxSeq = 0;
                for (const record of allRecords || []) {
                    if (record.transvidan_unique_id && typeof record.transvidan_unique_id === 'string') {
                        const seqStr = record.transvidan_unique_id.split('-').pop();
                        if (seqStr && /^\d+$/.test(seqStr)) {
                            const seqNum = parseInt(seqStr, 10);
                            if (!isNaN(seqNum) && seqNum > maxSeq) {
                                maxSeq = seqNum;
                            }
                        }
                    }
                }                 
                const nextSeqNum = maxSeq + 1;
                const nextSeq = nextSeqNum < 1000 
                    ? String(nextSeqNum).padStart(3, '0') 
                    : String(nextSeqNum);
                body.transvidan_unique_id = `${prefix}${nextSeq}`;
            }

            let resp = await newService.create(body)

            SendEmailOrSMS('PREGEN_TRANSVIDHAN_WELCOME', 'TRANSVIDAN', 0,0,0, resp?.id,'')

            return res.status(200).json(apiResponse.SUCCESS_RESP(resp, 'Enrollment Created Successfully'));
        } catch (err) {
            next(err);
        }
    }

    async upsert(req: any, res: any, next: any) {
        try {
            let { body } = req
            body.updatedAt = new Date();
            let query = {
                "$and": [
                    { "mobile_number": body?.mobile_number },
                    { "email": body?.email }
                ]
            }
            let resp = await newService.upsert(query, body)

            return res.status(200).json(apiResponse.SUCCESS_RESP(resp, 'Enrollment Upserted Successfully'));

        } catch (err) {
            next(err);
        }
    }

    async update(req: any, res: any, next: any) {
        try {
            let { body, params, headers } = req
            let decoded = await jsonWebToken.verify((headers.authorization).split(" ")[1]);

            let user_id = decoded.ID;
            let query = {
                "id": params?.id,
            }
            let getRecord = await newService.get(query)
            if (getRecord) {
                body.updatedAt = new Date();
                let resp = await newService.update(query, body,user_id)

                return res.status(200).json(apiResponse.SUCCESS_RESP(resp, 'Enrollment Updated Successfully'));
            } else {
                return res.status(404).json(apiResponse.FAILURE_RESP({}, {
                    name: "Record Not Found Error",
                    message: `Record Not Found`
                }, "Record Not Found"))
            }
            
        } catch (err) {
            next(err);
        }
    }

    async delete(req: any, res: any, next: any) {
        try {
            let { params } = req
            let query = {
                "id": params?.id
            }
            let resp = await newService.delete(query)
            return res.status(200).json(apiResponse.SUCCESS_RESP(resp, 'Enrollment Deleted Successfully'));
        } catch (err) {
            next(err);
        }
    }

    async get(req: any, res: any, next: any) {
        try {
            let { params } = req
            let query = {
                "id": params?.id
            }

            let resp = await newService.get(query)
            if (resp) {
                return res.status(200).json(apiResponse.SUCCESS_RESP(resp, "Enrollment Retrieved Successfully"))
            } else {
                return res.status(404).json(apiResponse.FAILURE_RESP({}, {
                    name: "Record Not Found Error",
                    message: `Record Not Found`
                }, "Record Not Found"))
            }

        } catch (err) {
            next(err);
        }
    }

    async list(req: any, res: any, next: any) {
        try {
            let { query, headers } = req
            let filterQuery: any = {}
            let and_conditions: any = []

            let decoded = await jsonWebToken.verify((headers.authorization).split(" ")[1]);
            let decoded_role: any = (typeof decoded.role === 'string') ? decoded.role : decoded.role?.code;

            if (decoded_role !== 'ADMIN' && decoded_role !== 'MASTER') {
                // If it's transvidhan hospital (or any other restricted role), filter by created_by_id
                filterQuery.created_by_id = decoded.ID;
            }

            if (query?.status) {
                if (query.status !== 'all' && query.status !== '') {
                    filterQuery.status = query.status;
                }
            } else {
                filterQuery.status = 'patient-enrollment';
            }            
            if (!(typeof query?.service_assigned === 'undefined')) {
                if (query.service_assigned === 'false' || query.service_assigned === false) {
                    filterQuery.assigned_record_id = { $exists: false };
                } else if (query.service_assigned === 'true' || query.service_assigned === true) {
                    filterQuery.assigned_record_id = { $exists: true };
                }
            }

            if (query?.search) {
                filterQuery.$or = [
                    { "first_name": { $regex: query.search, $options: "i" } },
                    { "last_name": { $regex: query.search, $options: "i" } },
                    { "mobile_number": { $regex: query.search, $options: "i" } },
                    { "email": { $regex: query.search, $options: "i" } }
                ]
                delete query?.search
            }

            let date_filter: any = {}
            if (!(typeof query?.from_date === 'undefined' || query?.from_date == "")) {
                const fromDate = new Date(query?.from_date);
                fromDate.setHours(0, 0, 0, 0); 
                date_filter["$gte"] = fromDate;
            }

            if (!(typeof query?.to_date === 'undefined' || query?.to_date == "")) {
                const toDate = new Date(query?.to_date);
                toDate.setHours(23, 59, 59, 999); 
                date_filter["$lte"] = toDate;
            }

            if (!(typeof date_filter["$gte"] === 'undefined')) {
                and_conditions.push({ createdAt: date_filter })
            } else if (!(typeof date_filter["$lte"] === 'undefined')) {
                and_conditions.push({ createdAt: date_filter })
            }

            let sort = { "createdAt": -1 }
            let per_page = parseInt(query?.per_page) || -1
            let page_no = 1
            if ((!(typeof query?.page_no === 'undefined')) && parseInt(query?.page_no) !== 0) {
                page_no = parseInt(query?.page_no)
            }

            if (and_conditions.length > 0) {
                if (filterQuery.$and) {
                    filterQuery.$and = [...filterQuery.$and, ...and_conditions]
                } else {
                    filterQuery.$and = and_conditions
                }
            }

            let resp = await newService.list(filterQuery, per_page, page_no, sort)

            for(let i = 0; i < resp?.resp?.length; i++) {
                let lead_record = resp?.resp[i]

                if(lead_record?.created_by_id) {
                    if (lead_record.created_by_role === 'TRANSVIDHAN_HOSPITAL' || lead_record.created_by_role === 'transvidhan hospital') {
                        const hospital_record: any = await getOne(TransvidhanHospital, { id: lead_record?.created_by_id });
                        if (hospital_record && resp && resp.resp && resp.resp[i]) {
                            resp.resp[i].created_by_name = hospital_record.hospital_name;
                        }
                    } else {
                        const user_record: any = await getOne(User, { id:  lead_record?.created_by_id });
                        if (user_record && resp && resp.resp && resp.resp[i]) {
                            resp.resp[i].created_by_name = user_record.first_name + ' ' + user_record.last_name;
                        }
                    }
                }
            }

            return res.status(200).json(apiResponse.SUCCESS_RESP_WITH_PAGINATION(resp?.pagination, resp?.resp, "Enrollment Cases retrieved Successfully"))
        } catch (err) {
            next(err);
        }
    }

    async assign_service(req: any, res: any, next: any) {
        try {
            let { body, params, headers } = req;
            let decoded = await jsonWebToken.verify((headers.authorization).split(" ")[1]);
            let user_id = decoded.ID;
            
            let query = { "id": params?.id };
            let enrollment = await newService.get(query);
            
            if (!enrollment) {
                return res.status(404).json(apiResponse.FAILURE_RESP({}, { name: "Not Found", message: "Enrollment not found" }, "Not Found"));
            }

            if ((enrollment as any).assigned_record_id) {
                return res.status(400).json(apiResponse.FAILURE_RESP({}, { name: "Already Assigned", message: "This enrollment is already assigned to a service" }, "Already Assigned"));
            }

            let service_required = body.service_required || body.service;
            if (!service_required) {
                return res.status(400).json(apiResponse.FAILURE_RESP({}, { name: "Bad Request", message: "service is required" }, "Bad Request"));
            }

            // Normalize service string
            const serviceLower = service_required.toLowerCase();
            if (serviceLower === "cryo-p") service_required = "Cryo-p";
            else if (serviceLower === "mesen") service_required = "Mesen";
            else if (serviceLower === "procedure") service_required = "Procedure";

            // Strip out properties that shouldn't be duplicated (id, _id, createdAt, updatedAt)
            const enrollmentData = (enrollment as any).toObject ? (enrollment as any).toObject() : enrollment;
            const { id, _id, createdAt, updatedAt, assigned_record_id, ...demographics } = enrollmentData;
            demographics.enrollment_id = params?.id;
            demographics.created_by_id = user_id;
            demographics.createdAt = new Date();
            demographics.service_required = service_required;

            if (body.cell_condition) {
                demographics.cell_condition = body.cell_condition;
            }

            let targetModel: any;
            let prefix: string = '';
            
            if (service_required === "Cryo-p") {
                targetModel = Transvidan;
                prefix = 'T';
            } else if (service_required === "Mesen") {
                targetModel = MesenCollection;
                prefix = 'M';
            } else if (service_required === "Procedure") {
                targetModel = ProcedureCollection;
                prefix = 'P';
            } else {
                return res.status(400).json(apiResponse.FAILURE_RESP({}, { name: "Bad Request", message: "Invalid service" }, "Bad Request"));
            }

            // Generate sequence number for specific model
            const now = new Date();
            const year = now.getFullYear();
            const month = String(now.getMonth() + 1).padStart(2, '0');
            const targetPrefix = `${prefix}-${year}-${month}-`;         
            const escapedPrefix = targetPrefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            
            let uniqueField = "transvidan_unique_id";
            if(service_required === "Mesen") uniqueField = "client_unique_id"; // or cell_unique_id
            if(service_required === "Procedure") uniqueField = "procedure_unique_id";

            const allRecords = await targetModel.find(
                { 
                    [uniqueField]: { 
                        $regex: `^${escapedPrefix}\\d+$`,
                        $options: ''
                    }
                },
                { [uniqueField]: 1 }
            ).lean();   
            let maxSeq = 0;
            for (const record of allRecords || []) {
                const uniqueVal = (record as any)[uniqueField];
                if (uniqueVal && typeof uniqueVal === 'string') {
                    const seqStr = uniqueVal.split('-').pop();
                    if (seqStr && /^\d+$/.test(seqStr)) {
                        const seqNum = parseInt(seqStr, 10);
                        if (!isNaN(seqNum) && seqNum > maxSeq) {
                            maxSeq = seqNum;
                        }
                    }
                }
            }                 
            const nextSeqNum = maxSeq + 1;
            const nextSeq = nextSeqNum < 1000 
                ? String(nextSeqNum).padStart(3, '0') 
                : String(nextSeqNum);
            
            demographics[uniqueField] = `${targetPrefix}${nextSeq}`;

            // Create record in specific collection
            let newRecord = await createDocument(targetModel, demographics);

            // Update enrollment record with the selected service, assigned_record_id, and update status
            await newService.update(query, { service_required, assigned_record_id: newRecord.id, status: "service-assigned", updatedAt: new Date() }, user_id);

            return res.status(200).json(apiResponse.SUCCESS_RESP(newRecord, 'Service Assigned and Workflow Record Created Successfully'));

        } catch (err) {
            next(err);
        }
    }
}

export default Handler

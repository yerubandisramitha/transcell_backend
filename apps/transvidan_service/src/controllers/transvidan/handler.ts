import Service from "./service";
const newService = new Service()
import { apiResponse, JsonWebToken, Transvidan, User, TransvidhanHospital, getOne } from "@transcell-backend/shared-utils";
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
            body.is_active = true;
            body.created_by_id = decoded.ID;
            body.created_by_role = decoded_role;
            body.source = body.source || 'portal';
            body.status = body.status || 'patient-enrollment';
            body.createdAt = new Date();

            if (!body.transvidan_unique_id) {
                const now = new Date();
                const year = now.getFullYear();
                const month = String(now.getMonth() + 1).padStart(2, '0');
                const prefix = `T-${year}-${month}-`;
                // Escape special regex characters in prefix for MongoDB regex
                const escapedPrefix = prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                // Find all records with transvidan_unique_id matching the current year-month pattern
                // Allow any number of digits (not just 3) to handle overflow cases
                const allRecords = await Transvidan.find(
                    {
                        transvidan_unique_id: {
                            $regex: `^${escapedPrefix}\\d+$`,
                            $options: ''
                        }
                    },
                    { transvidan_unique_id: 1 }
                ).lean();
                // Extract the highest sequence number (can be any number of digits)
                let maxSeq = 0;
                for (const record of allRecords || []) {
                    if (record.transvidan_unique_id && typeof record.transvidan_unique_id === 'string') {
                        // Extract the sequence number from transvidan_unique_id (can be any number of digits)
                        const seqStr = record.transvidan_unique_id.split('-').pop();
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
                body.transvidan_unique_id = `${prefix}${nextSeq}`;
            }

            let resp = await newService.create(body)

            SendEmailOrSMS('PREGEN_TRANSVIDHAN_WELCOME', 'TRANSVIDAN', 0, 0, 0, resp?.id, '')

            return res.status(200).json(apiResponse.SUCCESS_RESP(resp, 'Transvidan Case Created Successfully'));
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

            return res.status(200).json(apiResponse.SUCCESS_RESP(resp, 'Transvidan Case Upserted Successfully'));

        } catch (err) {
            next(err);
        }
    }

    async update(req: any, res: any, next: any) {
        try {
            let { body, params, headers } = req
            let decoded = await jsonWebToken.verify((headers.authorization).split(" ")[1]);

            const orConditions: any[] = [];
            if (body?.email && String(body.email).trim() !== '') {
                orConditions.push({ email: body.email });
            }
            if (body?.mobile_number && String(body.mobile_number).trim() !== '') {
                orConditions.push({ mobile_number: body.mobile_number });
            }

            // Only check for duplicates if at least one identifier is provided
            let user_resp: any = null;
            if (orConditions.length > 0) {
                let user_query = { $or: orConditions };
                user_resp = await newService.get(user_query);
            }
            if (user_resp && user_resp?.id !== parseInt(params?.id)) {
                return res.status(404).json(apiResponse.FAILURE_RESP({}, {
                    name: "User Already Exists",
                    message: `User Already Exists`
                }, "User Already Exists"))
            }

            let user_id = decoded.ID;
            let user_role = (typeof decoded.role === 'string') ? decoded.role : decoded.role?.code;
            let query = {
                "id": params?.id,
            }
            let getRecord = await newService.get(query)
            if (getRecord) {
                body.updatedAt = new Date();
                let resp = await newService.update(query, body, user_id, user_role)

                return res.status(200).json(apiResponse.SUCCESS_RESP(resp, 'Transvidan Case Updated Successfully'));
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
            return res.status(200).json(apiResponse.SUCCESS_RESP(resp, 'Transvidan Case Deleted Successfully'));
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
                return res.status(200).json(apiResponse.SUCCESS_RESP(resp, "Transvidan Case Retrieved Successfully"))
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

            if (decoded_role !== 'ADMIN' && decoded_role !== 'MASTER' && decoded_role !== 'TRANSVIDAN_TECHNICAL') {
                // If it's transvidhan hospital (or any other restricted role), filter by created_by_id
                filterQuery.created_by_id = decoded.ID;
            }

            if (!(typeof query?.status === 'undefined')) {
                filterQuery.status = query?.status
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
                fromDate.setHours(0, 0, 0, 0); // Set to the beginning of the day
                date_filter["$gte"] = fromDate;
            }

            if (!(typeof query?.to_date === 'undefined' || query?.to_date == "")) {
                const toDate = new Date(query?.to_date);
                toDate.setHours(23, 59, 59, 999); // Set to the end of the day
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

            if (and_conditions.length > 0)
                filterQuery = { "$and": and_conditions }

            console.log("11111111111111",filterQuery )

            let resp = await newService.list(filterQuery, per_page, page_no, sort)

            for (let i = 0; i < resp?.resp?.length; i++) {
                let lead_record = resp?.resp[i]

                if (lead_record?.created_by_id) {
                    if (lead_record.created_by_role === 'TRANSVIDHAN_HOSPITAL' || lead_record.created_by_role === 'transvidhan hospital') {
                        const hospital_record: any = await getOne(TransvidhanHospital, { id: lead_record?.created_by_id });
                        if (hospital_record && resp && resp.resp && resp.resp[i]) {
                            resp.resp[i].created_by_name = hospital_record.hospital_name;
                        }
                    } else {
                        const user_record: any = await getOne(User, { id: lead_record?.created_by_id });
                        if (user_record && resp && resp.resp && resp.resp[i]) {
                            resp.resp[i].created_by_name = user_record.first_name + ' ' + user_record.last_name;
                        }
                    }
                }
            }

            return res.status(200).json(apiResponse.SUCCESS_RESP_WITH_PAGINATION(resp?.pagination, resp?.resp, "Transvidan Cases retrieved Successfully"))
        } catch (err) {
            next(err);
        }
    }
}

export default Handler

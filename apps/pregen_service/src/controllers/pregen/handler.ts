import Service from "./service";
const newService = new Service()
import { apiResponse ,JsonWebToken,Pregen} from "@transcell-backend/shared-utils";
const jsonWebToken = new JsonWebToken();
import { SendEmailOrSMS } from '../../shared/utils/helpers/email_or_sms';

class Handler {

    async create(req: any, res: any, next: any) {
        try {
            let { body, headers } = req;
            let decoded = await jsonWebToken.verify((headers.authorization).split(" ")[1]);

            // let lead_query = {
            //     $or: [
            //         { email: body?.email },
            //         { mobile_number: body?.mobile_number }
            //     ]
            // }

            // let user = await newService.get(lead_query)
            // if (user) {
            //     return res.status(404).json(apiResponse.FAILURE_RESP({}, {
            //         name: "User Already Exists",
            //         message: `User Already Exists`
            //     }, "User Already Exists"))
            // }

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
            body.created_by_id = decoded.ID;
            body.source = body.source || 'portal';
            body.status = body.status || 'new';
            body.createdAt = new Date();

            if (!body.pregen_unique_id) {
                const now = new Date();
                const year = now.getFullYear();
                const month = String(now.getMonth() + 1).padStart(2, '0');
                const prefix = `P-${year}-${month}-`;         
                // Escape special regex characters in prefix for MongoDB regex
                const escapedPrefix = prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');                  
                // Find all records with pregen_unique_id matching the current year-month pattern
                // Allow any number of digits (not just 3) to handle overflow cases
                const allRecords = await Pregen.find(
                    { 
                        pregen_unique_id: { 
                            $regex: `^${escapedPrefix}\\d+$`,
                            $options: ''
                        }
                    },
                    { pregen_unique_id: 1 }
                ).lean();   
                // Extract the highest sequence number (can be any number of digits)
                let maxSeq = 0;
                for (const record of allRecords || []) {
                    if (record.pregen_unique_id && typeof record.pregen_unique_id === 'string') {
                        // Extract the sequence number from pregen_unique_id (can be any number of digits)
                        const seqStr = record.pregen_unique_id.split('-').pop();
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
                body.pregen_unique_id = `${prefix}${nextSeq}`;
            }
            
            let resp = await newService.create(body)


            // SendEmailOrSMS('WELCOME_PREGEN', 'PREGEN', 0, resp?.id, '')
            SendEmailOrSMS('PREGEN_TRANSVIDHAN_WELCOME', 'PREGEN', 0, resp?.id,0,0,'')


            // let role_data: any = await getOne(Role, { code: "PREGEN" });

            // if (role_data) {
            //     let role: any = {
            //         id: role_data?.id,
            //         name: role_data?.name,
            //         code: role_data?.code,
            //     };

            //     let user_payload = {
            //         role: role,
            //         first_name: body?.first_name || '',
            //         email: body?.email,
            //         mobile_number: body?.mobile_number,
            //         pregen_id: resp?.id,
            //     }

            //     await createDocument(User, user_payload);

            // }

            return res.status(200).json(apiResponse.SUCCESS_RESP(resp, 'Pregen Client Created Successfully'));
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

            return res.status(200).json(apiResponse.SUCCESS_RESP(resp, 'Pregen Client Upserted Successfully'));

        } catch (err) {
            next(err);
        }
    }

    async update(req: any, res: any, next: any) {
        try {
            let { body, params } = req

            const orConditions: any[] = [];
            if (body?.email && String(body.email).trim() !== '') {
                orConditions.push({ email: body.email });
            }
            if (body?.mobile_number && String(body.mobile_number).trim() !== '') {
                orConditions.push({ mobile_number: body.mobile_number });
            }

            // Only check for duplicates if at least one identifier is provided
            let user_resp:any = null;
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

            let query = {
                "id": params?.id,
            }
            let getRecord = await newService.get(query)
            if (getRecord) {           
                body.updatedAt = new Date();
                let resp = await newService.update(query, body)
                return res.status(200).json(apiResponse.SUCCESS_RESP(resp, 'Pregen Client Updated Successfully'));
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
            return res.status(200).json(apiResponse.SUCCESS_RESP(resp, 'Pregen Client Deleted Successfully'));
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
                return res.status(200).json(apiResponse.SUCCESS_RESP(resp, "Pregen Client Retrieved Successfully"))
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
            let decoded = await jsonWebToken.verify((headers.authorization).split(" ")[1]);
            let filterQuery: any = {}
            let and_conditions: any = []

            if (query?.search) {
                and_conditions.push({
                    $or: [
                        { "first_name": { $regex: query.search, $options: "i" } },
                        { "last_name": { $regex: query.search, $options: "i" } },
                        { "mobile_number": { $regex: query.search, $options: "i" } },
                        { "email": { $regex: query.search, $options: "i" } }
                    ]
                })
                delete query?.search
            }

            if (!(typeof query?.status === 'undefined')) {
                // Filter by enrollment_step field instead of status
                and_conditions.push({ "enrollment_step": query?.status })
                delete query?.status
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

             if( decoded.role === 'PREGEN' ){
                and_conditions.push( { "id": decoded.ID } )
            }

            // Merge all conditions properly
            if (and_conditions.length > 0) {
                if (Object.keys(filterQuery).length > 0) {
                    // If filterQuery has other conditions, merge them with $and
                    filterQuery = {
                        "$and": [
                            ...and_conditions,
                            filterQuery
                        ]
                    }
                } else {
                    // If filterQuery is empty, just use $and
                    filterQuery = { "$and": and_conditions }
                }
            }

            let resp = await newService.list(filterQuery, per_page, page_no, sort)
            
            // Calculate summary statistics
            const clients = resp.resp || []
            let total = clients.length
            let paymentPending = 0
            let reportGenerated = 0
            let completed = 0

            clients.forEach((client) => {
                const normalizedStatus = (client.status || "").toLowerCase()
                if (
                    normalizedStatus.includes("report generated") ||
                    client?.enrollment_step === "report-generated"
                ) {
                    completed += 1
                    reportGenerated += 1
                    return
                }
                if (
                    normalizedStatus.includes("pending") ||
                    client.enrollment_step === "payment"
                ) {
                    paymentPending += 1
                    return
                }
            })

            const summary = {
                total,
                paymentPending,
                reportGenerated,
                completed
            }

            return res.status(200).json(apiResponse.SUCCESS_RESP_WITH_PAGINATION_AND_SUMMARY(resp?.pagination, resp?.resp, summary, "Pregen Clients retrieved Successfully"))
        } catch (err) {
            next(err)
        }
    }

    async checkSyncStatus(req: any, res: any, next: any) {
        try {
            let { params } = req;
            let query = { id: params?.id };
            let resp = await newService.checkSyncStatus(query);
            return res.status(200).json(apiResponse.SUCCESS_RESP(resp, "Sync status checked successfully"));
        } catch (err) {
            next(err);
        }
    }

    async confirmSyncStatus(req: any, res: any, next: any) {
        try {
            let { params, body } = req;
            let query = { id: params?.id };
            let resp = await newService.confirmSyncStatus(query, body);
            return res.status(200).json(apiResponse.SUCCESS_RESP(resp, "Sync status confirmed and updated successfully"));
        } catch (err) {
            next(err);
        }
    }
}

export default Handler

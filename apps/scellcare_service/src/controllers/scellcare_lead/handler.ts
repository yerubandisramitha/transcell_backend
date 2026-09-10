// import { SendEmailOrSMS } from "../../shared/utils/helpers/email_or_sms";
import Service from "./service";
const newService = new Service()
import { apiResponse, JsonWebToken, User, getOne, ScellcareLead, SalesExecutive, TerritoryManager } from "@transcell-backend/shared-utils";
const jsonWebToken = new JsonWebToken();

class Handler {

    async create(req: any, res: any, next: any) {
        try {
            let { body, headers } = req

            // Build $or conditions only for fields that are actually provided and non-empty
            const orConditions: any[] = [];
            if (body?.email && String(body.email).trim() !== '') {
                orConditions.push({ email: body.email });
            }
            if (body?.mobile_number && String(body.mobile_number).trim() !== '') {
                orConditions.push({ mobile_number: body.mobile_number });
            }

            // Only check for duplicates if at least one identifier is provided
            let lead_resp = null;
            if (orConditions.length > 0) {
                let lead_query = { $or: orConditions };
                lead_resp = await newService.get(lead_query);
            }
            if (lead_resp) {
                return res.status(404).json(apiResponse.FAILURE_RESP({}, {
                    name: "Lead Already Exists",
                    message: `Lead Already Exists`
                }, "Lead Already Exists"))
            }

            let decoded = await jsonWebToken.verify((headers.authorization).split(" ")[1]);
            let decoded_role: any = (typeof decoded.role === 'string') ? decoded.role : decoded.role?.code;
            body.is_active = true;
            body.created_by_id = decoded.ID;
            body.created_by_role = decoded_role;
            body.createdAt = new Date();
            if (!body.lead_unique_id) {
                const now = new Date();
                const year = now.getFullYear();
                const month = String(now.getMonth() + 1).padStart(2, '0');
                const prefix = `L-${year}-${month}-`;         
                // Escape special regex characters in prefix for MongoDB regex
                const escapedPrefix = prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');                  
                // Find all records with lead_unique_id matching the current year-month pattern
                // Allow any number of digits (not just 3) to handle overflow cases
                const allRecords = await ScellcareLead.find(
                    { 
                        lead_unique_id: { 
                            $regex: `^${escapedPrefix}\\d+$`,
                            $options: ''
                        }
                    },
                    { lead_unique_id: 1 }
                ).lean();   
                // Extract the highest sequence number (can be any number of digits)
                let maxSeq = 0;
                for (const record of allRecords || []) {
                    if (record.lead_unique_id && typeof record.lead_unique_id === 'string') {
                        // Extract the sequence number from lead_unique_id (can be any number of digits)
                        const seqStr = record.lead_unique_id.split('-').pop();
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
                body.lead_unique_id = `${prefix}${nextSeq}`;
            }
            let lead_data:any = await newService.create(body)

        //     let role_data:any= await getOne(Role, {code: "SCELLCARE_LEAD"});
        //    if(role_data){
        //     let role:any = {
        //         id: role_data?.id,
        //         name: role_data?.name,
        //         code: role_data?.code,
        //     };

        //     let user_payload={
        //         role: role,
        //         first_name:body?.mother_name || '',
        //         last_name:body?.father_name || '',
        //         user_name: body?.email || body?.mobile_number || `lead_${Date.now()}`,
        //         email:body?.email,
        //         mobile_number:body?.mobile_number,
        //         scellcare_id: lead_data?.id,
        //     }

        //     await createDocument(User, user_payload);
        // }
        return res.status(200).json(apiResponse.SUCCESS_RESP(lead_data, 'ScellcareLead Created Successfully'));
        } catch (err) {
            next(err);
        }
    }

    async upsert(req: any, res: any, next: any) {
        try {
            let { body } = req
            // let decoded = await jsonWebToken.verify((headers.authorization).split(" ")[1]);
            // body.updated_by_id = decoded.ID;
            body.updatedAt = new Date();
            let query = {
            }
             let resp = await newService.upsert(query, body)

            return res.status(200).json(apiResponse.SUCCESS_RESP(resp, 'ScellcareLead Upserted Successfully'));

        } catch (err) {
            next(err);
        }
    }

    async update(req: any, res: any, next: any) {
        try {
            let { body, params, headers } = req

            let decoded = await jsonWebToken.verify((headers.authorization).split(" ")[1]);
            let decoded_role: any = (typeof decoded.role === 'string') ? decoded.role : decoded.role?.code;

            const orConditions: any[] = [];
            if (body?.email && String(body.email).trim() !== '') {
                orConditions.push({ email: body.email });
            }
            if (body?.mobile_number && String(body.mobile_number).trim() !== '') {
                orConditions.push({ mobile_number: body.mobile_number });
            }

            // Only check for duplicates if at least one identifier is provided
            let lead_resp:any = null;
            if (orConditions.length > 0) {
                let lead_query = { $or: orConditions };
                lead_resp = await newService.get(lead_query);
            }
            console.log("lead_resp---------", lead_resp?.id,  params?.id, typeof params?.id, typeof lead_resp?.id)
            if (lead_resp && lead_resp?.id !== parseInt(params?.id)) {
                return res.status(404).json(apiResponse.FAILURE_RESP({}, {
                    name: "Lead Already Exists",
                    message: `Lead Already Exists`
                }, "Lead Already Exists"))
            }

            let query = {
                "id": params?.id,
            }

            let getRecord = await newService.get(query)
             if (getRecord) {
                body.updatedAt = new Date();
                let resp = await newService.update(query, body, decoded.ID, decoded_role)
                return res.status(200).json(apiResponse.SUCCESS_RESP(resp, 'ScellcareLead Updated Successfully'));
            } else {
                return res.status(404).json(apiResponse.FAILURE_RESP({}, {
                    name: "Record Not Found Error",
                    message: `Record Not Found`
                }, "Record Not Found"))
            }

        } catch (err) {
            console.log("Handler update error:", err);
            next(err);
        }
    }

    async clientUpdate(req: any, res: any, next: any) {
        try {
            let { body, params } = req
            // let { params } = req
            let query = {
                "id": params?.id
            }

            let resp = await newService.clientUpdate(query, body)
            if (resp) {
                return res.status(200).json(apiResponse.SUCCESS_RESP(resp, "ScellcareLead Updated Successfully"))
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
             return res.status(200).json(apiResponse.SUCCESS_RESP(resp, 'ScellcareLead Deleted Successfully'));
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
                return res.status(200).json(apiResponse.SUCCESS_RESP(resp, "ScellcareLead Retrieved Successfully"))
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
            let { query, headers} = req
            let decoded = await jsonWebToken.verify((headers.authorization).split(" ")[1]);

            // `decoded.role` can be a string (e.g. 'SCELLCARE_LEAD') or an object with `code` (e.g. { code: 'SALES_EXECUTIVE' })
            let decoded_role: any = (typeof decoded.role === 'string') ? decoded.role : decoded.role?.code;
            let filterQuery: any = {}
            let and_conditions: any = []

            if (!(typeof query?.is_active === 'undefined')) {
                filterQuery.is_active = query?.is_active
            }

            if( decoded.role === 'SCELLCARE_LEAD' ){
                and_conditions.push( { "id": decoded.ID } )
            }

            // Role-based status filters
            if (decoded_role === 'SALES_EXECUTIVE') {
                // Fetch user to check their role.code
                const user: any = await getOne(User, { id: decoded.ID });
                const userRecord = Array.isArray(user) ? user[0] : user;
                const userRoleCode = userRecord?.role?.code;
                // Sales Executive can view: Paramedic Assignment, Sample Collection, Technical Processing, Generated PDF
                // and_conditions.push({
                //     "status": { 
                //         $in: ["Paramedic Assignment", "Sample Collection", "Technical Processing", "Generated PDF"]
                //     }
                // })
                if (userRoleCode !== 'SALES_EXECUTIVE') {
                    and_conditions.push({
                        $or: [
                            { "assigned_sales_executive": decoded.ID },
                            { "created_by_id": decoded.ID }
                        ]
                    });
                }
            }

            if(decoded_role == "COUNSELLOR" || decoded_role == "CHANNEL_PARTNER"){
                and_conditions.push({
                    $or: [
                        { "created_by_id": decoded.ID }
                    ]
                })
            }

            if (decoded_role === 'SCELLCARE_TECHNICAL') {
                // Technical can view: Sample Collection, Technical Processing, Generated PDF
                and_conditions.push({
                    "status": { 
                        $in: ["Sample Collection", "Technical Processing", "Generated PDF"]
                    }
                })
            }

            if (decoded_role === 'TERRITORY_MANAGER') {
                // const user: any = await getOne(User, { id: decoded.ID });
                // const userRecord = Array.isArray(user) ? user[0] : user;
                
                // if (userRecord && userRecord.email) {
                    const territoryManager: any = await getOne(TerritoryManager, { id: decoded.ID });
                    const tmRecord = Array.isArray(territoryManager) ? territoryManager[0] : territoryManager;
                    
                    if (tmRecord && tmRecord.assigned_sales_executives && tmRecord.assigned_sales_executives.length > 0) {
                        and_conditions.push({
                            "assigned_sales_executive": { $in: tmRecord.assigned_sales_executives }
                        });
                    } else {
                        // If no assigned sales executives, fetch nothing
                        and_conditions.push({ "assigned_sales_executive": { $in: [] } });
                    }
                // } else {
                //     and_conditions.push({ "assigned_sales_executive": { $in: [] } });
                // }
            }

            // if (decoded_role === 'SALES_HEAD') {
            //     // Sales Head can view records where amount_approval_status is not empty or created_by_id matches
            //     and_conditions.push({
            //         $or: [
            //             { "amount_approval_status": { $ne: '', $exists: true } },
            //             { "created_by_id": decoded.ID }
            //         ]
            //     })
            // }

            if (query?.search) {
                filterQuery.$or = [
                    { "mother_name": { $regex: query.search, $options: "i" } },
                    { "mobile_number": { $regex: query.search, $options: "i" } },
                    { "email": { $regex: query.search, $options: "i" } },
                    { "client_unique_id": { $regex: query.search, $options: "i" } },
                    { "lead_unique_id": { $regex: query.search, $options: "i" } }
                ]
                delete query?.search
            }

            if (query?.status) {
                and_conditions.push({ "status": query.status })
                delete query?.status
            }

            if (query?.call_outcome) {
                and_conditions.push({ "call_outcome": query.call_outcome })
                delete query?.call_outcome
            }

            let sort = { "createdAt": -1 }
            let per_page = parseInt(query?.per_page) || -1
            let page_no = 1
            if ((!(typeof query?.page_no === 'undefined')) && parseInt(query?.page_no) !== 0) {
                page_no = parseInt(query?.page_no)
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

            console.log(filterQuery);

            let resp = await newService.list(filterQuery, per_page, page_no, sort)
            for(let i = 0; i < resp?.resp?.length; i++) {
                let lead_record = resp?.resp[i]

                if (lead_record?.created_by_id) {
                    if (lead_record?.created_by_role === 'SALES_EXECUTIVE' && !lead_record?.assigned_sales_executive) {
                        const user_record: any = await getOne(User, { id: lead_record.created_by_id });
                        const user_creator: any = Array.isArray(user_record) ? user_record[0] : user_record;
                        
                        if (user_creator && user_creator.role && user_creator.role.code === 'SALES_EXECUTIVE') {
                            if (resp && resp.resp && resp.resp[i]) {
                                resp.resp[i].created_by_name = user_creator.first_name + ' ' + (user_creator.last_name || '');
                            }
                        } else {
                            const creatorSalesExecutive: any = await getOne(SalesExecutive, { id: lead_record.created_by_id });
                            const creator: any = Array.isArray(creatorSalesExecutive) ? creatorSalesExecutive[0] : creatorSalesExecutive;
                            if (creator && resp && resp.resp && resp.resp[i]) {
                                resp.resp[i].created_by_name = creator.full_name;
                            }
                        }
                    } else {
                        const useSalesExecutive = lead_record?.created_by_role === 'SALES_EXECUTIVE'
                            && lead_record?.created_by_id === lead_record?.assigned_sales_executive;

                        if (useSalesExecutive) {
                            const creatorSalesExecutive: any = await getOne(SalesExecutive, { id: lead_record.created_by_id });
                            const creator: any = Array.isArray(creatorSalesExecutive) ? creatorSalesExecutive[0] : creatorSalesExecutive;
                            if (creator && resp && resp.resp && resp.resp[i]) {
                                resp.resp[i].created_by_name = creator.full_name;
                            }
                        } else {
                            const user_record: any = await getOne(User, { id: lead_record.created_by_id });
                            const creator: any = Array.isArray(user_record) ? user_record[0] : user_record;
                            if (creator && resp && resp.resp && resp.resp[i]) {
                                resp.resp[i].created_by_name = creator.first_name + ' ' + (creator.last_name || '');
                            }
                        }
                    }
                }
            }

             return res.status(200).json(apiResponse.SUCCESS_RESP_WITH_PAGINATION(resp?.pagination, resp?.resp, "ScellcareLead retrieved Successfully"))
        } catch (err) {
            next(err);
        }
    }
}

export default Handler



import Service from "./service";
const newService = new Service()
import { apiResponse ,JsonWebToken, ScellcareLead} from "@transcell-backend/shared-utils";
const jsonWebToken = new JsonWebToken();

class Handler {

    async create(req: any, res: any, next: any) {
        try {
            let { body, headers } = req
            let decoded = await jsonWebToken.verify((headers.authorization).split(" ")[1]);
            body.is_active = true;
            body.created_by_id = decoded.ID;
            body.createdAt = new Date();
            if (!body.client_unique_id) {
                const now = new Date();
                const year = now.getFullYear();
                const month = String(now.getMonth() + 1).padStart(2, '0');
                const prefix = `CB-${year}-${month}-`;
                // Count existing records this month to generate next sequence
                const monthStart = new Date(year, now.getMonth(), 1, 0, 0, 0, 0);
                const nextMonthStart = new Date(year, now.getMonth() + 1, 1, 0, 0, 0, 0);
                const countThisMonth = await ScellcareLead.countDocuments({
                    createdAt: { $gte: monthStart, $lt: nextMonthStart }
                });
                const seq = String(countThisMonth + 1).padStart(3, '0');
                body.client_unique_id = `${prefix}${seq}`;
            }
            let resp = await newService.create(body)

            return res.status(200).json(apiResponse.SUCCESS_RESP(resp, 'ScellcareLead Created Successfully'));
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
                "$and": [
                    { "lookup_code": body?.lookup_code },
                    {"lookup_type": body?.lookup_type}
                ]
            }
             let resp = await newService.upsert(query, body)

            return res.status(200).json(apiResponse.SUCCESS_RESP(resp, 'ScellcareLead Upserted Successfully'));

        } catch (err) {
            next(err);
        }
    }

    async update(req: any, res: any, next: any) {
        try {
            let { body, params } = req
            // let decoded = await jsonWebToken.verify((headers.authorization).split(" ")[1]);
            // body.updated_by_id = decoded.ID;
            body.updatedAt = new Date();
            let query = {
                "id": params?.id,
            }
            let resp = await newService.update(query, body)

             return res.status(200).json(apiResponse.SUCCESS_RESP(resp, 'ScellcareLead Updated Successfully'));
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
            let { query } = req
            let filterQuery: any = {}
            let and_conditions: any = []

            if (!(typeof query?.is_active === 'undefined')) {
                filterQuery.is_active = query?.is_active
            }

           if (query?.search) {
                filterQuery.$or = [
                    { "mother_name": { $regex: query.search, $options: "i" } },
                    { "mobile_number": { $regex: query.search, $options: "i" } },
                    { "email": { $regex: query.search, $options: "i" } },
                    { "client_unique_id": { $regex: query.search, $options: "i" } }
                ]
                delete query?.search
            }

            let sort = { "createdAt": -1 }
            let per_page = parseInt(query?.per_page) || -1
            let page_no = 1
            if ((!(typeof query?.page_no === 'undefined')) && parseInt(query?.page_no) !== 0) {
                page_no = parseInt(query?.page_no)
            }

            if (and_conditions.length > 0)
                filterQuery = { "$and": and_conditions }

            let resp = await newService.list(filterQuery, per_page, page_no, sort)

             return res.status(200).json(apiResponse.SUCCESS_RESP_WITH_PAGINATION(resp?.pagination, resp?.resp, "ScellcareLead retrieved Successfully"))
        } catch (err) {
            next(err);
        }
    }
}

export default Handler



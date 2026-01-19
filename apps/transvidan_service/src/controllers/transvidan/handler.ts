import Service from "./service";
const newService = new Service()
import { apiResponse, JsonWebToken } from "@transcell-backend/shared-utils";
const jsonWebToken = new JsonWebToken();

class Handler {

    async create(req: any, res: any, next: any) {
        try {
            let { body, headers } = req;
            let decoded = await jsonWebToken.verify((headers.authorization).split(" ")[1]);
            body.created_by_id = decoded.ID;
            body.source = body.source || 'portal';
            body.status = body.status || 'patient-enrollment';
            body.createdAt = new Date();
            let resp = await newService.create(body)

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
            let { body, params } = req
            let query = {
                "id": params?.id,
            }
            let getRecord = await newService.get(query)
            if (getRecord) {
                body.updatedAt = new Date();
                let resp = await newService.update(query, body)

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
            let { query } = req
            let filterQuery: any = {}
            let and_conditions: any = []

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

            let sort = { "createdAt": -1 }
            let per_page = parseInt(query?.per_page) || -1
            let page_no = 1
            if ((!(typeof query?.page_no === 'undefined')) && parseInt(query?.page_no) !== 0) {
                page_no = parseInt(query?.page_no)
            }

            if (and_conditions.length > 0)
                filterQuery = { "$and": and_conditions }

            let resp = await newService.list(filterQuery, per_page, page_no, sort)

            return res.status(200).json(apiResponse.SUCCESS_RESP_WITH_PAGINATION(resp?.pagination, resp?.resp, "Transvidan Cases retrieved Successfully"))
        } catch (err) {
            next(err);
        }
    }
}

export default Handler

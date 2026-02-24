import Service from "./service";
const newService = new Service()
import { apiResponse ,JsonWebToken} from "@transcell-backend/shared-utils";

const jsonWebToken = new JsonWebToken();

class Handler {

    async create(req: any, res: any, next: any) {
        try {
            let { body, headers } = req
            let decoded = await jsonWebToken.verify((headers.authorization).split(" ")[1]);
            body.is_active = true;
            body.created_by_id = decoded.ID;
            body.createdAt = new Date();
            let resp = await newService.create(body)

            return res.status(200).json(apiResponse.SUCCESS_RESP(resp, 'Payment Type Created Successfully'));
        } catch (err) {
            next(err);
        }
    }


    async update(req: any, res: any, next: any) {
        try {
            let { body, params } = req
            body.updatedAt = new Date();
            let query = {
                "id": params?.id
            }
            let resp = await newService.update(query, body)

             return res.status(200).json(apiResponse.SUCCESS_RESP(resp, 'Payment Type Updated Successfully'));
        } catch (err) {
            next(err);
        }
    }

    async bulkUpdate(req: any, res: any, next: any) {
        try {
            let { body } = req;
            const resp: any[] = [];

            for (const item of body) {
                let query = {
                    "id": item?.id
                }
                let getResp = await newService.get(query)
                if (getResp) {
                    let payload = {
                        duration: item?.duration,
                        updatedAt: new Date()
                    }
                    await newService.update(query, payload)
                    resp.push(getResp)
                } else {
                    return res.status(404).json(apiResponse.FAILURE_RESP({}, {
                        name: "Record Not Found Error",
                        message: `Record Not Found`
                    }, "Record Not Found"))
                }

            }

            return res.status(200).json(apiResponse.SUCCESS_RESP(resp, 'Payment Types Bulk Updated Successfully'));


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
             return res.status(200).json(apiResponse.SUCCESS_RESP(resp, 'Payment Type Deleted Successfully'));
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
              return res.status(200).json(apiResponse.SUCCESS_RESP(resp, "Payment Type Retrieved Successfully"))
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

            if (!(typeof query?.category_type === 'undefined')) {
                filterQuery.category_type = query?.category_type
            }

            let sort = { "createdAt": -1 }
            let per_page = parseInt(query?.per_page) || 10
            let page_no = 1
            if ((!(typeof query?.page_no === 'undefined')) && parseInt(query?.page_no) !== 0) {
                page_no = parseInt(query?.page_no)
            }

            if (and_conditions.length > 0)
                filterQuery = { "$and": and_conditions }

            let resp = await newService.list(filterQuery, per_page, page_no, sort)

             return res.status(200).json(apiResponse.SUCCESS_RESP_WITH_PAGINATION(resp?.pagination, resp?.resp, "Payment Type retrieved Successfully"))
        } catch (err) {
            next(err);
        }
    }
}

export default Handler



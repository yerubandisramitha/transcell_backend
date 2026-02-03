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

            return res.status(200).json(apiResponse.SUCCESS_RESP(resp, 'Notification History Created Successfully'));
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

            return res.status(200).json(apiResponse.SUCCESS_RESP(resp, 'Notification History Upserted Successfully'));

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
                "id": params?.id
            }
            let resp = await newService.update(query, body)

             return res.status(200).json(apiResponse.SUCCESS_RESP(resp, 'Notification History Updated Successfully'));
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
             return res.status(200).json(apiResponse.SUCCESS_RESP(resp, 'Notification History Deleted Successfully'));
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
                return res.status(200).json(apiResponse.SUCCESS_RESP(resp, "Notification History Retrieved Successfully"))
            } else {
                return res.status(404).json(apiResponse.FAILURE_RESP({}, {
                    name: "Record Not Found Error",
                    message: `Record Not Found`
                }, "Record Not Found"))
            }
            // return res.status(200).json(apiResponse.SUCCESS_RESP(resp, 'Notification History Retrieved Successfully'));
        } catch (err) {
            next(err);
        }
    }

    async list(req: any, res: any, next: any) {
        try {
            let { query, headers} = req
            let decoded = await jsonWebToken.verify((headers.authorization).split(" ")[1]);
            let filterQuery: any = {}
            let and_conditions: any = []
            let decoded_role:any = decoded.role === 'SCELLCARE_LEAD' ? 'SCELLCARE_LEAD' : decoded.role?.code;

            if((decoded_role === 'SCELLCARE_LEAD')){
                and_conditions.push({lead_id: decoded.ID })
                and_conditions.push({user_type: 'SCELLCARE_LEAD' })
            }else{
                and_conditions.push({user_id: decoded.ID })
                and_conditions.push({user_type: decoded_role })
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

             return res.status(200).json(apiResponse.SUCCESS_RESP_WITH_PAGINATION(resp?.pagination, resp?.resp, "Notification History retrieved Successfully"))
        } catch (err) {
            next(err);
        }
    }

    async markAsRead(req: any, res: any, next: any) {
        try {
            let {headers } = req
            let decoded = await jsonWebToken.verify((headers.authorization).split(" ")[1]);
            let filterQuery: any = {}
            let and_conditions: any = []
            let decoded_role:any = decoded.role === (typeof decoded.role === 'string') ? decoded.role : decoded.role?.code;

            if((decoded_role === 'SCELLCARE_LEAD')){
                and_conditions.push({lead_id: decoded.ID })
                and_conditions.push({user_type: 'SCELLCARE_LEAD' })
            }else if((decoded_role === 'PREGEN')){
                and_conditions.push({pregen_id: decoded.ID })
                and_conditions.push({user_type: 'PREGEN' })
            }else{
                and_conditions.push({user_id: decoded.ID })
                and_conditions.push({user_type: decoded_role })
            }

            // Only mark unread messages as read
            and_conditions.push({read_message: false})

            if (and_conditions.length > 0)
                filterQuery = { "$and": and_conditions }

            let resp = await newService.markAsRead(filterQuery)

            return res.status(200).json(apiResponse.SUCCESS_RESP({ modifiedCount: resp.modifiedCount }, "Messages marked as read successfully"))
        } catch (err) {
            next(err);
        }
    }
}

export default Handler



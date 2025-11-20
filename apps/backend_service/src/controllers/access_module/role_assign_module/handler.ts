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

            return res.status(200).json(apiResponse.SUCCESS_RESP(resp, 'Role_Assign_Module Created Successfully'));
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

            return res.status(200).json(apiResponse.SUCCESS_RESP(resp, 'Role_Assign_Module Upserted Successfully'));

        } catch (err) {
            next(err);
        }
    }

    async update(req: any, res: any, next: any) {
        try {
            let { body } = req
            // let decoded = await jsonWebToken.verify((headers.authorization).split(" ")[1]);
            // body.updated_by_id = decoded.ID;
        
            
            // Ensure body is an array
            if (!Array.isArray(body)) {
                return res.status(400).json(apiResponse.FAILURE_RESP({}, {
                    name: "Invalid Request",
                    message: "Body must be an array"
                }, "Body must be an array"));
            }
            
            const resp: any[] = [];
            
            for (const item of body) {
                console.log("item: ", item);
            
                
                const updateFields = {
                    is_view: item?.is_view,
                    is_edit: item?.is_edit,
                    is_delete: item?.is_delete
                };
                
                // Check if record exists with role_id and module_id
                const existingRecordFilter = { 
                    role_id: item?.role_id, 
                    module_id: item?.module_id 
                };
                
                console.log("existingRecordFilter: ", existingRecordFilter);
                
                const existingRecords = await newService.get(existingRecordFilter);
                
                console.log("existingRecords: ", existingRecords);
                
                if (existingRecords != null) {
                    console.log("update....");
                    // Update existing record using the query filter
                    const updateQuery = { 
                        role_id: item?.role_id, 
                        module_id: item?.module_id 
                    };
                    const updateData = {
                        ...updateFields,
                        updatedAt: new Date()
                    };
                    resp.push(await newService.update(updateQuery, updateData));
                } else {
                    console.log("create....");
                    // Create new record - Mongoose create accepts arrays
                    resp.push(await newService.create([item]));
                }
            }

            return res.status(200).json(apiResponse.SUCCESS_RESP(resp, 'Role_Assign_Module Updated Successfully'));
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
             return res.status(200).json(apiResponse.SUCCESS_RESP(resp, 'Role_Assign_Module Deleted Successfully'));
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
                return res.status(200).json(apiResponse.SUCCESS_RESP(resp, "Role_Assign_Module Retrieved Successfully"))
            } else {
                return res.status(404).json(apiResponse.FAILURE_RESP({}, {
                    name: "Record Not Found Error",
                    message: `Record Not Found`
                }, "Record Not Found"))
            }
            // return res.status(200).json(apiResponse.SUCCESS_RESP(resp, 'Role_Assign_Module Retrieved Successfully'));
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

            if (!(typeof query?.lookup_type === 'undefined')) {
                filterQuery.lookup_type = query?.lookup_type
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

             return res.status(200).json(apiResponse.SUCCESS_RESP_WITH_PAGINATION(resp?.pagination, resp?.resp, "Role_Assign_Module retrieved Successfully"))
        } catch (err) {
            next(err);
        }
    }
}

export default Handler



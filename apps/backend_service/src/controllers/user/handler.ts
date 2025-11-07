
import Service from "./service";
const newService = new Service()
import { apiResponse ,JsonWebToken} from "@transcell-backend/shared-utils";
const jsonWebToken = new JsonWebToken();

import { GlobalEnv } from '../../config/env'

class Handler {

    async create(req: any, res: any, next: any) {
        try {
            // let { body, headers } = req
            let { body } = req
            // let decoded = await jsonWebToken.verify((headers.authorization).split(" ")[1]);
            body.is_active = true;
            // body.created_by_id = decoded.ID;
            body.createdAt = new Date();
            let resp = await newService.create(body)

            return res.status(200).json(apiResponse.SUCCESS_RESP(resp, 'User Created Successfully'));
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
                    { "lookup_type": body?.lookup_type }
                ]
            }
            let resp = await newService.upsert(query, body)

            return res.status(200).json(apiResponse.SUCCESS_RESP(resp, 'User Upserted Successfully'));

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

            return res.status(200).json(apiResponse.SUCCESS_RESP(resp, 'User Updated Successfully'));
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
            return res.status(200).json(apiResponse.SUCCESS_RESP(resp, 'User Deleted Successfully'));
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
                return res.status(200).json(apiResponse.SUCCESS_RESP(resp, "User Retrieved Successfully"))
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

            return res.status(200).json(apiResponse.SUCCESS_RESP_WITH_PAGINATION(resp?.pagination, resp?.resp, "User retrieved Successfully"))
        } catch (err) {
            next(err);
        }
    }


    async login(req:any, res:any, next:any) {
        try {
            const { body } = req
            console.log("Body in login handler ======>>>> ", body)
            const query = {
                $and: [
                    { user_name: body?.user_name },
                    { password: body?.password }
                ],  
            };
            let resp: any 
            if (body?.role && body?.role != "" && body?.role != "SCELLCARE_LEAD") {
                resp = await newService.get(query)
            } else if (body?.role && body?.role == "SCELLCARE_LEAD") {
                resp = await newService.getScellcareLead(query)
            }

            if (resp?.is_active == false) {
                return res.status(404).json(apiResponse.FAILURE_RESP({}, {
                    name: "User Not Found",
                    message: `User Not Found`
                }, "User Not Found"))
            }


            if (resp) {
                if (resp?.password == body?.password) {

                    const data: any = {}
                    let final_name =''
                    if(body?.role != "SCELLCARE_LEAD"){
                        final_name = resp?.first_name + " " + resp?.last_name
                    }else{
                        final_name = resp?.mother_name
                    }
                    data.payload = {
                        ID: resp?.id,
                        role: resp?.role,
                        name: final_name,
                        email: resp?.email,
                        mobile_number: resp?.mobile_number
                    }

                    if(body?.keep_logged_in){
                        data.exp = "30d"
                    }else{
                        const expirationTime = GlobalEnv.EXPIRY_TIME
                        data.exp = expirationTime
                    }

                    const token = await jsonWebToken.sign(data)
                    const response = {
                        id: resp?.id,
                        role:resp?.role,
                        name: final_name,
                        email: resp?.email,
                        mobile_number: resp?.mobile_number,
                        token: token
                    }

                    return res.status(200).json(apiResponse.SUCCESS_RESP(response, "Login Successfully"))

                } else {
                    return res.status(500).json(apiResponse.FAILURE_RESP({}, {
                        name: "Invalid Credential",
                        message: `Invalid Username or Password`
                    }, "Invalid Username or Password"))
                }
            
            } else {

                 return res.status(404).json(apiResponse.FAILURE_RESP({}, {
                    name: "Record Not Found Error",
                    message: `Record Not Found`
                }, "Record Not Found"))


            }
        } catch (err) {
            console.log("Handler Error in login===========>>>> ", err)
            return res.status(500).json(apiResponse.FAILURE_RESP({}, {
                name: "Handler Error",
                message: `${err}`
            }, "Handler error"))
        }
    }
}

export default Handler



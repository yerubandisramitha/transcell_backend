import Service from "./service";
const newService = new Service()
import { apiResponse } from "@transcell-backend/shared-utils";

// const jsonWebToken = new JsonWebToken();

class Handler {


    async leadData(req: any, res: any, next: any) {
        try {
            let { params } = req
            let query = {
                "id": params?.id
            }
            
            let resp = await newService.leadData(query)
             if (resp) {
                return res.status(200).json(apiResponse.SUCCESS_RESP(resp, "LookupCode Retrieved Successfully"))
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


    async adminDashboard(req: any, res: any, next: any) {
        try {
            let { params } = req
            let query = {
                "id": params?.id
            }
            
            let resp = await newService.adminDashboard(query)
             if (resp) {
                return res.status(200).json(apiResponse.SUCCESS_RESP(resp, "LookupCode Retrieved Successfully"))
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

    async leadCountSummary(req: any, res: any, next: any) {
        try {
            let { query } = req;
            
            let resp = await newService.leadCountSummary(query);
            if (resp) {
                return res.status(200).json(apiResponse.SUCCESS_RESP(resp, "Lead count summary retrieved successfully"));
            } else {
                return res.status(404).json(apiResponse.FAILURE_RESP({}, {
                    name: "Record Not Found Error",
                    message: `Record Not Found`
                }, "Record Not Found"));
            }
        } catch (err) {
            next(err);
        }
    }

}

export default Handler



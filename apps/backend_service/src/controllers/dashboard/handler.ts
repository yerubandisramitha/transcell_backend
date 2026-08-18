import Service from "./service";
const newService = new Service()
import { apiResponse, JsonWebToken } from "@transcell-backend/shared-utils";

// const jsonWebToken = new JsonWebToken();
const jsonWebToken = new JsonWebToken();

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

    async roleDashboard(req: any, res: any, next: any) {
        try {
            const { headers } = req;

            const authHeader = headers.authorization;
            if (!authHeader) {
                return res.status(401).json(
                    apiResponse.FAILURE_RESP(
                        {},
                        {
                            name: "Unauthorized",
                            message: "Authorization header missing",
                        },
                        "Unauthorized",
                    ),
                );
            }

            const token = authHeader.split(" ")[1];
            const decoded: any = await jsonWebToken.verify(token);

            const rawRole = decoded?.role;
            let roleValue: string | null = null;
            if (typeof rawRole === "string") {
                roleValue = rawRole;
            } else if (rawRole && typeof rawRole === "object") {
                roleValue = rawRole.code || rawRole.name || null;
            }

            const userContext = {
                email: decoded?.email || null,
                id: decoded?.ID || decoded?.id || null,
            };

            const queryParams = req.query || {};

            const resp = await newService.roleDashboard(roleValue, userContext, queryParams);

            if (resp) {
                return res
                    .status(200)
                    .json(apiResponse.SUCCESS_RESP(resp, "Dashboard Retrieved Successfully"));
            } else {
                return res.status(404).json(
                    apiResponse.FAILURE_RESP(
                        {},
                        {
                            name: "Record Not Found Error",
                            message: `Record Not Found`,
                        },
                        "Record Not Found",
                    ),
                );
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

    async tranvidanCountSummary(req: any, res: any, next: any) {
        try {
            let { query, headers } = req;
            let filterQuery: any = { ...query };

            if (headers && headers.authorization) {
                let decoded: any = await jsonWebToken.verify((headers.authorization).split(" ")[1]);
                let decoded_role: any = (typeof decoded.role === 'string') ? decoded.role : decoded.role?.code;

                if (decoded_role !== 'ADMIN' && decoded_role !== 'MASTER') {
                    // If it's transvidhan hospital (or any other restricted role), filter by created_by_id
                    filterQuery.created_by_id = decoded.ID || decoded.id;
                }
            }
            
            let resp = await newService.tranvidanCountSummary(filterQuery);
             if (resp) {
                return res.status(200).json(apiResponse.SUCCESS_RESP(resp, "Transvidan summary retrieved successfully"));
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



import Service from "./service";
import { apiResponse, JsonWebToken, ScellcareLead, getOne } from "@transcell-backend/shared-utils";
import { v4 as uuidv4 } from 'uuid';
import razorpay from 'razorpay';
import UserServerSettingsService from "../user_server_settings/service";
const jsonWebToken = new JsonWebToken();
const newService = new Service();
const userServerSettingsService = new UserServerSettingsService();

class Handler {

    async create(req: any, res: any, next: any) {
        try {
            let { body, headers } = req
            let decoded = await jsonWebToken.verify((headers.authorization).split(" ")[1]);
            body.is_active = true;
            body.created_by_id = decoded.ID;
            body.createdAt = new Date();
            let resp = await newService.create(body)

            return res.status(200).json(apiResponse.SUCCESS_RESP(resp, 'LookupCode Created Successfully'));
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

            return res.status(200).json(apiResponse.SUCCESS_RESP(resp, 'LookupCode Upserted Successfully'));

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

            return res.status(200).json(apiResponse.SUCCESS_RESP(resp, 'LookupCode Updated Successfully'));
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
            return res.status(200).json(apiResponse.SUCCESS_RESP(resp, 'LookupCode Deleted Successfully'));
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
                return res.status(200).json(apiResponse.SUCCESS_RESP(resp, "LookupCode Retrieved Successfully"))
            } else {
                return res.status(404).json(apiResponse.FAILURE_RESP({}, {
                    name: "Record Not Found Error",
                    message: `Record Not Found`
                }, "Record Not Found"))
            }
            // return res.status(200).json(apiResponse.SUCCESS_RESP(resp, 'LookupCode Retrieved Successfully'));
        } catch (err) {
            next(err);
        }
    }

    async list(req: any, res: any, next: any) {
        try {
            let { query } = req
            let filterQuery: any = {
                payment_status: 'PAID'
            }
            let and_conditions: any = []


            if (!(typeof query?.payment_transaction_id === 'undefined')) {
                filterQuery.payment_transaction_id = query?.payment_transaction_id
            }

            if(!(typeof query?.created_by_id === 'undefined')) {
                filterQuery.created_by_id = query?.created_by_id
            }

            if(!(typeof query?.category === 'undefined')) {
                filterQuery.category = query?.category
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

            for(let i = 0; i < resp?.resp?.length; i++) {
                let payout = resp?.resp[i]

                if(payout?.created_by_id && payout?.category === 'SCELLCARE') {
                   const lead: any = await getOne(ScellcareLead, { id:  payout?.created_by_id });
                    if (lead && resp && resp.resp && resp.resp[i]) {
                        resp.resp[i].created_by_name = lead.mother_name;
                    }
                }
            }

            return res.status(200).json(apiResponse.SUCCESS_RESP_WITH_PAGINATION(resp?.pagination, resp?.resp, "LookupCode retrieved Successfully"))
        } catch (err) {
            next(err);
        }
    }

    async CreateRazorPayOrder(req: any, res: any, next: any) {
        console.log("entered CreateRazorPayOrder----------->");
        
        const { body: request, headers } = req;
        let decoded = await jsonWebToken.verify((headers.authorization).split(" ")[1]);

        // Fetch active Razorpay payment provider settings dynamically
        const razorpaySettings = await userServerSettingsService.get({
            code: "RAZOR_PAY",
            setting_type: "PAYMENT_GATEWAY",
            is_active: true
        });

        if (!razorpaySettings || !razorpaySettings.sections) {
            return res.status(400).json(apiResponse.FAILURE_RESP({}, {}, "Razorpay payment provider not found or not configured"));
        }

        // Extract key_id and secret from provider settings
        let razor_pay_key_id = '';
        let razor_pay_secret_key = '';

        // Find fields with key_id and secret
        for (const section of razorpaySettings.sections) {
            for (const field of section.fields) {
                if (field.field_key === 'razor_pay_key_id') {
                    razor_pay_key_id = field.value || '';
                }
                if (field.field_key === 'razor_pay_secret_key') {
                    razor_pay_secret_key = field.value || '';
                }
            }
        }

        console.log("razor_pay_key_id------------------", razor_pay_key_id)
        console.log("razor_pay_secret_key------------", razor_pay_secret_key)

        if (!razor_pay_key_id || !razor_pay_secret_key) {
            return res.status(400).json(apiResponse.FAILURE_RESP({}, {}, "Razorpay key_id or secret_key not configured"));
        }

        const razorClient = new razorpay({ key_id: razor_pay_key_id, key_secret: razor_pay_secret_key })
        var amount = Math.round(parseFloat(request["amount"]));
        var razorpay_transaction_id = uuidv4();

        var options = {
            amount: amount,
            currency: "INR",
            receipt: razorpay_transaction_id,
        };

        console.log("razorpay payload", options);

        await razorClient.orders.create(
            options,
            async function (err: any, razorpayOrderDetails: any) {
                if (err) {
                    console.log("=======>>>ERROR: CreateRazorPayOrder", err)
                    return res.status(400).json(apiResponse.FAILURE_RESP({}, {
                        name: "Razorpay Authentication Error",
                        message: err.error?.description || "Authentication failed with Razorpay"
                    }, "Failed to create Razorpay order"))
                }

                let create_payout = {
                    amount: amount,
                    payment_status: 'NOT-PAID',
                    payment_transaction_id: razorpayOrderDetails?.id,
                    created_by_id: decoded.ID,
                    category: request["category"],
                }
                console.log("----------  payment data--------------", create_payout)
                let resp = await newService.create(create_payout)
                console.log("resp == > ", JSON.stringify(resp))

                return res.status(200).json(apiResponse.SUCCESS_RESP(razorpayOrderDetails, "Payout Created Successfully"))
            }
        );

    }

    async razorpayCallback(req: any, res: any, next: any) {
        try {
            let { body} = req
            console.log("entered razorpayCallback", body);

            let get_query = {
                payment_transaction_id: body?.payment_transaction_id
            }

            let getPayout: any = await newService.get(get_query)
            if (getPayout) {
                let query = {
                    id: getPayout?.id
                }

                let update_body = {
                    payment_status: 'PAID',
                }
                
                await newService.update(query, update_body)
                return res.status(200).json(apiResponse.SUCCESS_RESP({}, "Payout Updated Successfully"))
            } else {
                return res.status(500).json(apiResponse.FAILURE_RESP({}, {
                    name: "Record Not Found Error",
                    message: `Record Not Found`
                }, "Record Not Found"))
            }
            // return res.status(200).json(apiResponse.SUCCESS_RESP({}, "StudentCoursePayment Updated Successfully"))
        } catch (err) {
            console.log("Handler Error ===========>>>> ", err)
            return res.status(500).json(apiResponse.FAILURE_RESP({}, {
                name: "Handler Error",
                message: `${err}`
            }, "Handler error"))
        }
    }
}

export default Handler



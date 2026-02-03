import Service from "./service";
const newService = new Service()
import { apiResponse, JsonWebToken, ScellcareLead, getOne, User, Pregen } from "@transcell-backend/shared-utils";
import { GlobalEnv } from "../../config/env";
import { v4 as uuidv4 } from 'uuid';
import razorpay from 'razorpay'

import { SendEmailOrSMS } from '../../shared/utils/helpers/email_or_sms';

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

            let sort = { "createdAt": -1 }
            let per_page = parseInt(query?.per_page) || -1
            let page_no = 1
            if ((!(typeof query?.page_no === 'undefined')) && parseInt(query?.page_no) !== 0) {
                page_no = parseInt(query?.page_no)
            }

            if (and_conditions.length > 0)
                filterQuery = { ...filterQuery, "$and": and_conditions }

            let resp = await newService.list(filterQuery, per_page, page_no, sort)

            for(let i = 0; i < resp?.resp?.length; i++) {
                let payout = resp?.resp[i]

                if(payout?.created_by_id && payout?.category === 'SCELLCARE') {
                   const lead: any = await getOne(ScellcareLead, { id:  payout?.created_by_id });
                    if (lead && resp && resp.resp && resp.resp[i]) {
                        resp.resp[i].created_by_name = lead.mother_name;
                        resp.resp[i].client_unique_id = lead.client_unique_id;
                    }
                }else if(payout?.created_by_id && payout?.category === 'PREGEN') {
                   const pregen: any = await getOne(Pregen, { id:  payout?.created_by_id }); 
                    if (pregen && resp && resp.resp && resp.resp[i]) {
                        resp.resp[i].created_by_name = pregen.first_name + ' ' + (pregen.last_name || '');
                        resp.resp[i].client_unique_id = pregen.client_unique_id;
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

        const razor_pay_key_id = GlobalEnv.RAZOR_PAY_KEY_ID
        const razor_pay_sceret_key = GlobalEnv.RAZOR_PAY_KEY_SECRET
        console.log("razor_pay_key_id------------------", razor_pay_key_id)
        console.log("razor_pay_sceret_key------------", razor_pay_sceret_key)
        const razorClient = new razorpay({ key_id: razor_pay_key_id, key_secret: razor_pay_sceret_key })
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
                    return err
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

                if(getPayout?.category == 'SCELLCARE'){
                    let sales_head:any = await getOne(User,{"role.code":"SALES_HEAD"})
                    let accountant:any = await getOne(User,{"role.code":"ACCOUNTS"})
                    SendEmailOrSMS('PAYMENT_PAID','SALES_HEAD',sales_head?.id,getPayout?.created_by_id,0,'',{amount:getPayout?.amount/100,transaction_id:getPayout?.payment_transaction_id})
                    SendEmailOrSMS('PAYMENT_PAID','ACCOUNTS',accountant?.id,getPayout?.created_by_id,0,'',{amount:getPayout?.amount/100,transaction_id:getPayout?.payment_transaction_id})
                    SendEmailOrSMS('CLIENT_PAYMENT_PAID','SCELLCARE_LEAD',0,getPayout?.created_by_id,0,'',{amount:getPayout?.amount/100,transaction_id:getPayout?.payment_transaction_id})

                }else if(getPayout?.category == 'PREGEN'){
                     let sales_head:any = await getOne(User,{"role.code":"SALES_HEAD"})
                    let accountant:any = await getOne(User,{"role.code":"ACCOUNTS"})
                    SendEmailOrSMS('PAYMENT_PAID','SALES_HEAD',sales_head?.id,getPayout?.created_by_id,0,'',{amount:getPayout?.amount/100,transaction_id:getPayout?.payment_transaction_id})
                    SendEmailOrSMS('PAYMENT_PAID','ACCOUNTS',accountant?.id,getPayout?.created_by_id,0,'',{amount:getPayout?.amount/100,transaction_id:getPayout?.payment_transaction_id})
                    SendEmailOrSMS('CLIENT_PAYMENT_PAID','PREGEN',0,0,getPayout?.created_by_id,'',{amount:getPayout?.amount/100,transaction_id:getPayout?.payment_transaction_id})
                    // Additional logic for OTHER category if needed
                }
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



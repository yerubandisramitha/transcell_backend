import Service from "./service";
const newService = new Service()
import { apiResponse, JsonWebToken, ScellcareLead, getOne, User, Pregen, SalesExecutive, Transvidan, UserServerSettings, MesenCollection, ProcedureCollection, TransvidhanHospital } from "@transcell-backend/shared-utils";
// import { GlobalEnv } from "../../config/env";
import { v4 as uuidv4 } from 'uuid';
import razorpay from 'razorpay'

import { SendEmailOrSMS } from '../../shared/utils/helpers/email_or_sms';
import { getLookupCodeId } from "../../shared/utils/helpers/getlookupcodeid";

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
             let resp:any = await newService.get(query)
            if (resp) {

                 resp = await newService.update(query, body)
            }else {
                return res.status(404).json(apiResponse.FAILURE_RESP({}, {
                    name: "Record Not Found Error",
                    message: `Record Not Found`
                }, "Record Not Found"))
            }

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

            let resp:any = await newService.get(query)
            if (resp) {
               if (resp.category === 'SCELLCARE') {
                const leadQuery: any = resp?.user_unique_id
                    ? { lead_unique_id: resp.user_unique_id }
                    : (resp?.client_unique_id ? { client_unique_id: resp.client_unique_id } : { id: resp.created_by_id });
                const lead: any = await getOne(ScellcareLead, leadQuery);
                if (lead) {
                    resp.client_unique_id = lead.client_unique_id;
                    resp.payment_package = lead.payment_package;
                    resp.package_amount = lead.package_amount;
                    resp.final_payment_amount = lead.final_payment_amount;
                    resp.paid_by_name = lead.mother_name;
                    resp.paid_by_mobile = lead.mobile_number;
                    resp.paid_by_email = lead.email;

                    let sales_executive: any = await getOne(SalesExecutive, { id: lead.assigned_sales_executive });
                    if (sales_executive) {
                        resp.sales_executive_full_name = sales_executive.full_name;
                        resp.sales_executive_primary_phone = sales_executive.primary_phone;
                        resp.sales_executive_email_address = sales_executive.email_address;
                    }
                }

                if (resp?.created_by_id) {
                    if (resp?.created_by_role === 'SCELLCARE_LEAD') {
                        const creatorLead: any = await getOne(ScellcareLead, { id: resp.created_by_id });
                        if (creatorLead) {
                            resp.created_by_name = creatorLead.mother_name;
                            resp.created_by_mobile = creatorLead.mobile_number;
                            resp.created_by_email = creatorLead.email;
                        }
                    } else if (resp?.created_by_role === 'SALES_EXECUTIVE') {
                        const creatorSalesExecutive: any = await getOne(SalesExecutive, { id: resp.created_by_id });
                        if (creatorSalesExecutive) {
                            resp.created_by_name = creatorSalesExecutive.full_name;
                            resp.created_by_mobile = creatorSalesExecutive.primary_phone;
                            resp.created_by_email = creatorSalesExecutive.email_address;
                        }
                    } else {
                        const creatorUser: any = await getOne(User, { id: resp.created_by_id });
                        if (creatorUser) {
                            resp.created_by_name = creatorUser.first_name + ' ' + (creatorUser.last_name || '');
                            resp.created_by_mobile = creatorUser.mobile_number;
                            resp.created_by_email = creatorUser.email;
                        }
                    }
                }
               }else if (resp.category === 'PREGEN') {
                const pregen: any = await getOne(Pregen, { id: resp.created_by_id });
                if (pregen) {
                    resp.created_by_name = pregen.first_name + ' ' + (pregen.last_name || '');
                    resp.client_unique_id = pregen.client_unique_id;
                    resp.created_by_email = pregen.email;
                    resp.created_by_mobile = pregen.mobile_number;
                    resp.payment_package = pregen.payment_package;
                    resp.package_amount = pregen.package_amount;
                    resp.paid_by_name = pregen.first_name + ' ' + (pregen.last_name || '');
                    resp.paid_by_mobile = pregen.mobile_number;
                    resp.paid_by_email = pregen.email;
                }
            }else if (resp.category === 'TRANSVIDHAN') {
                if (resp.created_by_role === 'TRANSVIDHAN_HOSPITAL' || resp.created_by_role === 'transvidhan hospital') {
                    const hospital: any = await getOne(TransvidhanHospital, { id: resp.created_by_id });
                    if (hospital) {
                        resp.created_by_name = hospital.hospital_name;
                        resp.created_by_email = hospital.hospital_email || hospital.doctor_email;
                        resp.created_by_mobile = hospital.hospital_primary_phone || hospital.doctor_primary_phone;
                    }
                } else {
                    const user: any = await getOne(User, { id: resp.created_by_id });
                    if (user) {
                        resp.created_by_name = user.first_name + ' ' + (user.last_name || '');
                        resp.created_by_email = user.email;
                        resp.created_by_mobile = user.mobile_number;
                    }
                }

                let transvidan: any = await getOne(Transvidan, { client_unique_id: resp.client_unique_id });
                if (transvidan) {
                    resp.payment_package = transvidan.payment_package_type;
                    resp.package_amount = transvidan.payment_package_amount;
                    resp.additional_package_amount = transvidan.additional_package_amount;
                    resp.payment_additional_package_amount = transvidan.payment_additional_package_amount;
                    resp.final_payment_amount = transvidan.payment_final_amount;
                    resp.payment_actual_final_amount = transvidan.payment_actual_final_amount;
                    resp.payment_mode = transvidan.payment_mode;
                    resp.payment_package_duration = transvidan.payment_package_duration;
                    resp.payment_transaction_datetime = transvidan.payment_transaction_datetime;

                    resp.paid_by_name = transvidan.first_name + ' ' + (transvidan.last_name || '');
                    resp.paid_by_mobile = transvidan.mobile_number;
                    resp.paid_by_email = transvidan.email;
                }
            } else if (resp.category === 'CELL') {
                if (resp.created_by_role === 'TRANSVIDHAN_HOSPITAL' || resp.created_by_role === 'transvidhan hospital') {
                    const hospital: any = await getOne(TransvidhanHospital, { id: resp.created_by_id });
                    if (hospital) {
                        resp.created_by_name = hospital.hospital_name;
                        resp.created_by_email = hospital.hospital_email || hospital.doctor_email;
                        resp.created_by_mobile = hospital.hospital_primary_phone || hospital.doctor_primary_phone;
                    }
                } else {
                    const user: any = await getOne(User, { id: resp.created_by_id });
                    if (user) {
                        resp.created_by_name = user.first_name + ' ' + (user.last_name || '');
                        resp.created_by_email = user.email;
                        resp.created_by_mobile = user.mobile_number;
                    }
                }

                let mesen: any = await getOne(MesenCollection, { client_unique_id: resp.client_unique_id });
                if (mesen) {
                    resp.payment_package = 'CELL'; // Or appropriate field if it exists
                    resp.package_amount = mesen.cost;
                    resp.final_payment_amount = mesen.cost;
                    resp.payment_mode = mesen.mode_of_payment;
                    resp.payment_transaction_datetime = mesen.payment_transaction_datetime;

                    resp.paid_by_name = mesen.first_name + ' ' + (mesen.last_name || '');
                    resp.paid_by_mobile = mesen.mobile_number;
                    resp.paid_by_email = mesen.email;
                }
            } else if (resp.category === 'PROCEDURE') {
                if (resp.created_by_role === 'TRANSVIDHAN_HOSPITAL' || resp.created_by_role === 'transvidhan hospital') {
                    const hospital: any = await getOne(TransvidhanHospital, { id: resp.created_by_id });
                    if (hospital) {
                        resp.created_by_name = hospital.hospital_name;
                        resp.created_by_email = hospital.hospital_email || hospital.doctor_email;
                        resp.created_by_mobile = hospital.hospital_primary_phone || hospital.doctor_primary_phone;
                    }
                } else {
                    const user: any = await getOne(User, { id: resp.created_by_id });
                    if (user) {
                        resp.created_by_name = user.first_name + ' ' + (user.last_name || '');
                        resp.created_by_email = user.email;
                        resp.created_by_mobile = user.mobile_number;
                    }
                }

                let procedure: any = await getOne(ProcedureCollection, { client_unique_id: resp.client_unique_id });
                if (procedure) {
                    resp.payment_package = procedure.payment_package_type;
                    resp.package_amount = procedure.payment_package_amount;
                    resp.additional_package_amount = procedure.additional_package_amount;
                    resp.payment_additional_package_amount = procedure.payment_additional_package_amount;
                    resp.final_payment_amount = procedure.payment_final_amount;
                    resp.payment_actual_final_amount = procedure.payment_actual_final_amount;
                    resp.payment_mode = procedure.payment_mode;
                    resp.payment_package_duration = procedure.payment_package_duration;
                    resp.payment_transaction_datetime = procedure.payment_transaction_datetime;

                    resp.paid_by_name = procedure.first_name + ' ' + (procedure.last_name || '');
                    resp.paid_by_mobile = procedure.mobile_number;
                    resp.paid_by_email = procedure.email;
                }
            }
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
            let { query, headers } = req
            let filterQuery: any = {
                payment_status: 'PAID'
            }
            let and_conditions: any = []
            let decoded = await jsonWebToken.verify((headers.authorization).split(" ")[1]);
            let decoded_role: any = (typeof decoded.role === 'string') ? decoded.role : decoded?.role?.code;

            if (query?.search) {
                filterQuery.$or = [
                    { "payment_transaction_id": { $regex: query.search, $options: "i" } },
                    { "user_unique_id": { $regex: query.search, $options: "i" } },
                    { "client_unique_id": { $regex: query.search, $options: "i" } }
                ]
                delete query?.search
            }

            if (!(typeof query?.payment_transaction_id === 'undefined')) {
                filterQuery.payment_transaction_id = query?.payment_transaction_id
            }

            if(decoded_role=="SCELLCARE"){
                let scellcare:any = await getOne(ScellcareLead, { id: decoded.ID });
                if(scellcare){
                    filterQuery.user_unique_id = scellcare?.user_unique_id;
                    filterQuery.client_unique_id = scellcare?.client_unique_id;
                }
            }else if(decoded_role !== 'ADMIN' && decoded_role !== 'MASTER' && decoded_role !== "ACCOUNTS") {
                filterQuery.created_by_id = decoded.ID
            }

            if(!(typeof query?.category === 'undefined')) {
                filterQuery.category = query?.category
            }

            let date_filter: any = {}
            if (!(typeof query?.from_date === 'undefined' || query?.from_date == "")) {
                const fromDate = new Date(query?.from_date);
                fromDate.setHours(0, 0, 0, 0);
                date_filter["$gte"] = fromDate;
            }

            if (!(typeof query?.to_date === 'undefined' || query?.to_date == "")) {
                const toDate = new Date(query?.to_date);
                toDate.setHours(23, 59, 59, 999);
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

            // SCELLCARE: grouped by user_unique_id with aggregation pagination
            if (query?.category === 'SCELLCARE') {
                const scellcareResp = await newService.listScellcareGrouped(filterQuery, per_page, page_no, sort);
                const groups = scellcareResp?.resp || [];

                for (const group of groups) {
                    await attachCreatorDetails(group);
                    const lead: any = group.user_unique_id
                        ? await getOne(ScellcareLead, { lead_unique_id: group.user_unique_id })
                        : null;
                    if (lead) {
                        group.client_unique_id = lead.client_unique_id || group.client_unique_id;
                    }
                }

                return res.status(200).json(
                    apiResponse.SUCCESS_RESP_WITH_PAGINATION(scellcareResp?.pagination, groups, "LookupCode retrieved Successfully")
                );
            }

            // TRANSVIDHAN: grouped by client_unique_id with aggregation pagination
            if (query?.category === 'TRANSVIDHAN') {
                const transvidhanResp = await newService.listTransvidhanGrouped(filterQuery, per_page, page_no, sort);
                const groups = transvidhanResp?.resp || [];

                for (const group of groups) {
                    if (group?.created_by_id) {
                        if (group.created_by_role === 'TRANSVIDHAN_HOSPITAL' || group.created_by_role === 'transvidhan hospital') {
                            const hospital: any = await getOne(TransvidhanHospital, { id: group.created_by_id });
                            if (hospital) {
                                group.created_by_name = hospital.hospital_name;
                                group.created_by_mobile = hospital.hospital_primary_phone || hospital.doctor_primary_phone;
                                group.created_by_email = hospital.hospital_email || hospital.doctor_email;
                            }
                        } else {
                            const user: any = await getOne(User, { id: group.created_by_id });
                            if (user) {
                                group.created_by_name = user.first_name + ' ' + (user.last_name || '');
                                group.created_by_mobile = user.mobile_number;
                                group.created_by_email = user.email;
                            }
                        }
                    }
                }

                return res.status(200).json(
                    apiResponse.SUCCESS_RESP_WITH_PAGINATION(transvidhanResp?.pagination, groups, "LookupCode retrieved Successfully")
                );
            }

            // PREGEN, CELL, and other categories: flat list with normal DB pagination
            let resp = await newService.list(filterQuery, per_page, page_no, sort)
            let listPayload: any = resp?.resp;

            for (let i = 0; i < listPayload?.length; i++) {
                let payout = listPayload[i];
                if (payout?.created_by_id && payout?.category === 'PREGEN') {
                    const pregen: any = await getOne(Pregen, { id: payout.created_by_id });
                    if (pregen) {
                        listPayload[i].created_by_name = pregen.first_name + ' ' + (pregen.last_name || '');
                        listPayload[i].created_by_mobile = pregen.mobile_number;
                        listPayload[i].created_by_email = pregen.email;
                        listPayload[i].client_unique_id = pregen.client_unique_id;
                    }
                } else if (payout?.created_by_id && (payout?.category === 'CELL' || payout?.category === 'PROCEDURE')) {
                    if (payout.created_by_role === 'TRANSVIDHAN_HOSPITAL' || payout.created_by_role === 'transvidhan hospital') {
                        const hospital: any = await getOne(TransvidhanHospital, { id: payout.created_by_id });
                        if (hospital) {
                            listPayload[i].created_by_name = hospital.hospital_name;
                            listPayload[i].created_by_mobile = hospital.hospital_primary_phone || hospital.doctor_primary_phone;
                            listPayload[i].created_by_email = hospital.hospital_email || hospital.doctor_email;
                        }
                    } else {
                        const user: any = await getOne(User, { id: payout.created_by_id });
                        if (user) {
                            listPayload[i].created_by_name = user.first_name + ' ' + (user.last_name || '');
                            listPayload[i].created_by_mobile = user.mobile_number;
                            listPayload[i].created_by_email = user.email;
                        }
                    }
                }
            }

            return res.status(200).json(
                apiResponse.SUCCESS_RESP_WITH_PAGINATION(resp?.pagination, listPayload, "LookupCode retrieved Successfully")
            );
        } catch (err) {
            next(err);
        }
    }

    async payoutsList(req: any, res: any, next: any) {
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
                   const lead: any = await getOne(ScellcareLead, { lead_unique_id:  payout?.user_unique_id });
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
                }else if(payout?.created_by_id && (payout?.category === 'TRANSVIDHAN' || payout?.category === 'CELL' || payout?.category === 'PROCEDURE')) {
                    if (payout.created_by_role === 'TRANSVIDHAN_HOSPITAL' || payout.created_by_role === 'transvidhan hospital') {
                        const hospital: any = await getOne(TransvidhanHospital, { id: payout.created_by_id });
                        if (hospital && resp && resp.resp && resp.resp[i]) {
                            resp.resp[i].created_by_name = hospital.hospital_name;
                        }
                    } else {
                        const userData: any = await getOne(User, { id:  payout?.created_by_id }); 
                        if (userData && resp && resp.resp && resp.resp[i]) {
                            resp.resp[i].created_by_name = userData.first_name + ' ' + (userData.last_name || '');
                        } 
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

        // const razor_pay_key_id = GlobalEnv.RAZOR_PAY_KEY_ID
        // const razor_pay_secret_key = GlobalEnv.RAZOR_PAY_KEY_SECRET
        let razor_pay_key_id = ''
        let razor_pay_secret_key = ''
        const setting_type_id = await getLookupCodeId('SERVER_SETTING_TYPE', 'PAYMENT_GATEWAY')
        const razorPayData: any = await getOne(UserServerSettings, {
            code: "RAZOR_PAY",
            setting_type_id: setting_type_id,
            is_active: true
        });

        if(!razorPayData) {
           return res.status(400).json(apiResponse.FAILURE_RESP({}, {}, "Razorpay payment provider not found or not configured")); 
        }else{
            for (const section of razorPayData.sections) {
            for (const field of section.fields) {
                if (field.field_key === 'razor_pay_key_id') {
                    razor_pay_key_id = field.value || '';
                }
                if (field.field_key === 'razor_pay_secret_key') {
                    razor_pay_secret_key = field.value || '';
                }
            }
        }
        }
        console.log("razor_pay_key_id------------------", razor_pay_key_id)
        console.log("razor_pay_secret_key------------", razor_pay_secret_key)
        const razorClient = new razorpay({ key_id: razor_pay_key_id, key_secret: razor_pay_secret_key })
        var amount = Math.round(parseFloat(request["amount"]));
        var razorpay_transaction_id = uuidv4();

        var options = {
            amount: amount,
            currency: "INR",
            receipt: razorpay_transaction_id,
        };

        console.log("razorpay payload", options);
        let user_unique_id: any = '';
        if(request['category'] === 'SCELLCARE') {
            let scellcare_record:any = await getOne(ScellcareLead, { id: decoded.ID });
            if(scellcare_record) {
                user_unique_id = scellcare_record?.lead_unique_id
            }
        }


        await razorClient.orders.create(
            options,
            async function (err: any, razorpayOrderDetails: any) {
                if (err) {
                    console.log("=======>>>ERROR: CreateRazorPayOrder", err)
                    return err
                }

                let create_payout = {
                    amount: amount,
                    payment_type:"ONLINE",
                    payment_status: 'NOT-PAID',
                    payment_transaction_id: razorpayOrderDetails?.id,
                    created_by_id: decoded.ID,
                    category: request["category"],
                    user_unique_id: request["category"]=="SCELLCARE"? user_unique_id:""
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

                let update_body:any = {
                    payment_status: 'PAID',
                }

                // if(getPayout?.category == 'SCELLCARE'){
                //     const lead: any = await getOne(ScellcareLead, { id:getPayout?.created_by_id });
                //     update_body['client_unique_id'] = lead?.client_unique_id
                // }else if(getPayout?.category == 'PREGEN'){
                //       const pregen: any = await getOne(Pregen, { id:getPayout?.created_by_id });
                //     update_body['client_unique_id'] = pregen?.client_unique_id
                // }

                
                await newService.update(query, update_body)

                if(getPayout?.category == 'SCELLCARE'){
                    let sales_head:any = await getOne(User,{"role.code":"SALES_HEAD"})
                    let accountant:any = await getOne(User,{"role.code":"ACCOUNTS"})
                    SendEmailOrSMS('PAYMENT_PAID','SALES_HEAD',sales_head?.id,getPayout?.created_by_id,0,0,'',{amount:getPayout?.amount/100,transaction_id:getPayout?.payment_transaction_id})
                    SendEmailOrSMS('PAYMENT_PAID','ACCOUNTS',accountant?.id,getPayout?.created_by_id,0,0,'',{amount:getPayout?.amount/100,transaction_id:getPayout?.payment_transaction_id})
                    SendEmailOrSMS('CLIENT_PAYMENT_PAID','SCELLCARE_LEAD',0,getPayout?.created_by_id,0,0,'',{amount:getPayout?.amount/100,transaction_id:getPayout?.payment_transaction_id})

                }else if(getPayout?.category == 'PREGEN'){
                     let sales_head:any = await getOne(User,{"role.code":"SALES_HEAD"})
                    let accountant:any = await getOne(User,{"role.code":"ACCOUNTS"})
                    SendEmailOrSMS('PAYMENT_PAID','SALES_HEAD',sales_head?.id,getPayout?.created_by_id,0,0,'',{amount:getPayout?.amount/100,transaction_id:getPayout?.payment_transaction_id})
                    SendEmailOrSMS('PAYMENT_PAID','ACCOUNTS',accountant?.id,getPayout?.created_by_id,0,0,'',{amount:getPayout?.amount/100,transaction_id:getPayout?.payment_transaction_id})
                    SendEmailOrSMS('CLIENT_PAYMENT_PAID','PREGEN',0,0,getPayout?.created_by_id,0,'',{amount:getPayout?.amount/100,transaction_id:getPayout?.payment_transaction_id})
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

async function attachCreatorDetails(group: any) {
    if (!group?.created_by_id) return;
    if (group.created_by_role === 'SCELLCARE_LEAD') {
        const creatorLead: any = await getOne(ScellcareLead, { id: group.created_by_id });
        if (creatorLead) {
            group.created_by_name = creatorLead.mother_name;
            group.created_by_mobile = creatorLead.mobile_number;
            group.created_by_email = creatorLead.email;
        }
    } else if (group.created_by_role === 'SALES_EXECUTIVE') {
        const creatorSalesExecutive: any = await getOne(SalesExecutive, { id: group.created_by_id });
        if (creatorSalesExecutive) {
            group.created_by_name = creatorSalesExecutive.full_name;
            group.created_by_mobile = creatorSalesExecutive.primary_phone;
            group.created_by_email = creatorSalesExecutive.email_address;
        }
    } else {
        const creatorUser: any = await getOne(User, { id: group.created_by_id });
        if (creatorUser) {
            group.created_by_name = creatorUser.first_name + ' ' + (creatorUser.last_name || '');
            group.created_by_mobile = creatorUser.mobile_number;
            group.created_by_email = creatorUser.email;
        }
    }
}

export default Handler



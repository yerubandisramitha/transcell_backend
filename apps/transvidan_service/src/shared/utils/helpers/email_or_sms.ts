// import {
//     NotificationHistory, NotificationTemplate, User, UserServerSettings,
//     sendSMSUsingMSG91, sendEmailUsingMSG91,

//     getOne, createDocument,
//     ScellcareLead,Payout
// } from '@transcell-backend/shared-utils'


// import { GetNotificationTemplate } from "../../../controllers/notification_template/dto";
// import { GetUser } from "../../../controllers/auth/dto";
// import { CourseOrderDetail } from "../../../controllers/course/dto";
// import { jobDetail } from "../../../controllers/jobs/dto";
// import { getUserServerSettings } from "../../../controllers/server_settings/dto";



// import { getLookupCodeId } from "./getlookupcodeid"

// import { GlobalEnv } from "../../../config/env";

// const notificationTemplate = NotificationTemplate.getInstance();
// const user_model = User.getInstance();
// const course_model = CourseOrder.getInstance();
// const job_model = Jobs.getInstance();
// const notificationHistory = NotificationHistory.getInstance();
// const user_server_setting = UserServerSettings.getInstance();


const SendEmailOrSMS = async (template_name: any, notification_user_type: any, core_user_id = 0, lead_id = 0, otp = "") => {
    try {
        console.log("SendEmailOrSMS Called ==================>", template_name, notification_user_type, core_user_id, lead_id, otp)
        // const variable_details: any = {
        //     otp: otp,
        //     app_name: "Transcell Biosciences",
        //     valid_min: "5"
        // }
        // let to_email = ""
        // let to_mobile_number = ""

        // const filterQuery = {
        //     $and: [
        //         {
        //             "template_category": template_name
        //         },
        //         {
        //             is_active: true
        //         }
        //     ]
        // }
        // console.log("Filter Query", filterQuery)
        // // let resp = await GetNotificationTemplate(filterQuery)
        // // const select_fields = GetNotificationTemplate
        // // const resp = await notificationTemplate.findOneWithProjection(GlobalEnv.MONGO_DB_URL, GlobalEnv.MONGO_DB_NAME, filterQuery, select_fields)
        // const resp = await getOne(NotificationTemplate, filterQuery);
        // console.log("Notification Template Resp ====>>>", resp)

        // if (!resp) {
        //     return
        // }
        // const template_details = JSON.parse(JSON.stringify(resp))
        // // let user_data = {}
        // console.log("user id == ", core_user_id)
        // // if (template_name == "ACCOUNT_CREATION") {
        // //     variable_details.welcome = true
        // // }

        // let core_user_resp: any = {}

        // if (core_user_id != 0) {
        //     const user_query = {
        //         id: core_user_id
        //     }

        //     // let core_user_resp = await get_core_user(filterQuery)
        //     // const select_fields = GetUser
        //     // core_user_resp = await user_model.readUser(GlobalEnv.MONGO_DB_URL, GlobalEnv.MONGO_DB_NAME, filterQuery, select_fields)
        //     core_user_resp = await getOne(User, user_query);

        //     if (core_user_resp) {
        //         // user_data = core_user_resp
        //         to_email = core_user_resp?.email
        //         to_mobile_number = core_user_resp?.mobile_number
        //         template_details.subject = template_details?.subject.replaceAll("[USER_NAME]", (core_user_resp.first_name != '' ? core_user_resp.first_name : core_user_resp?.email != '' ? core_user_resp.email : core_user_resp.mobile_number))
        //         template_details.subject = template_details?.subject.replaceAll("[APP_NAME]", "Transcell Biosciences")
        //         template_details.description = template_details?.description.replaceAll("[USER_NAME]", (core_user_resp.first_name != '' ? core_user_resp.first_name : core_user_resp?.email != '' ? core_user_resp.email : core_user_resp.mobile_number))
        //         template_details.description = template_details?.description.replaceAll("[APP_NAME]", "Transcell Biosciences")
        //         template_details.description = template_details?.description.replaceAll("[OTP]", otp)

        //         variable_details.user_name = core_user_resp?.first_name

        //     }
        // }



        // if (lead_id != 0) {
        //     const filterQuery = {
        //         id: lead_id
        //     }

        //     const lead_resp: any = await getOne(ScellcareLead, filterQuery);
        //     if (lead_resp) {
        //         template_details.subject = template_details?.subject.replaceAll("[USER_NAME]", (core_user_resp.first_name != '' ? core_user_resp.first_name : core_user_resp?.email != '' ? core_user_resp.email : core_user_resp.mobile_number))
        //         template_details.description = template_details?.description.replaceAll("[USER_NAME]", (core_user_resp.first_name != '' ? core_user_resp.first_name : core_user_resp?.email != '' ? core_user_resp.email : core_user_resp.mobile_number))

        //         template_details.subject = template_details.subject.replaceAll("[CLIENT_UNIQUE_ID]", lead_resp?.client_unique_id)
        //         template_details.subject = template_details.subject.replaceAll("[PACKAGE_TYPE]", lead_resp?.payment_package)
        //         template_details.subject = template_details.subject.replaceAll("[AMOUNT]", lead_resp?.package_amount)
        //         template_details.subject = template_details.subject.replaceAll("[REQUESTED_AMOUNT]", lead_resp?.package_amount_requested)     
        //         template_details.subject = template_details.subject.replaceAll("[PARAMEDIC_NAME]", lead_resp?.paramedic_details?.paramedic_name)
        //         template_details.subject = template_details.subject.replaceAll("[PARAMEDIC_HOSTPITAL_NAME]", lead_resp?.paramedic_details?.hospital_name) 
        //         template_details.subject = template_details.subject.replaceAll("[REPORT_LINK]", lead_resp?.technical_report_link || '')
                
        //         template_details.description = template_details.description.replaceAll("[CLIENT_UNIQUE_ID]", lead_resp?.client_unique_id)
        //         template_details.description = template_details.description.replaceAll("[PACKAGE_TYPE]", lead_resp?.payment_package)
        //         template_details.description = template_details.description.replaceAll("[AMOUNT]", lead_resp?.package_amount)
        //         template_details.description = template_details.description.replaceAll("[REQUESTED_AMOUNT]", lead_resp?.package_amount_requested)
        //         template_details.description = template_details.description.replaceAll("[PARAMEDIC_NAME]", lead_resp?.paramedic_details?.paramedic_name)
        //         template_details.description = template_details.description.replaceAll("[PARAMEDIC_HOSTPITAL_NAME]", lead_resp?.paramedic_details?.hospital_name)
        //         template_details.description = template_details.description.replaceAll("[REPORT_LINK]", lead_resp?.technical_report_link || '')

        //         let payout_data:any = await getOne(Payout, {created_by_id:lead_id,category:"SCELLCARE",payment_status:"PAID"});
        //         if(payout_data){
        //             template_details.subject = template_details.subject.replaceAll("[CATEGORY]", 'SCELLCARE');
        //             template_details.subject = template_details.subject.replaceAll("[PAID_AMOUNT]", payout_data?.amount/100);
        //             template_details.subject = template_details.subject.replaceAll("[TRANSACTION_ID]", payout_data?.payment_transaction_id);

        //             template_details.description = template_details.description.replaceAll("[PAID_AMOUNT]", payout_data?.amount/100);
        //             template_details.description = template_details.description.replaceAll("[CATEGORY]", 'SCELLCARE');
        //             template_details.description = template_details.description.replaceAll("[TRANSACTION_ID]", payout_data?.payment_transaction_id);
        //         }

        //         // variable_details.course_name = lead_resp?.course_descriptor?.name
        //     }
        // }

        // // if (job_order_id != 0) {
        // //     const filterQuery = {
        // //         order_id: job_order_id
        // //     }
        // //     const select_fields = jobDetail;
        // //     const job_resp = await job_model.findOneWithProjection(GlobalEnv.MONGO_DB_URL, GlobalEnv.MONGO_DB_NAME, filterQuery, select_fields)

        // //     if (job_resp) {
        // //         template_details.subject = template_details.subject.replaceAll("[JOB_TITLE]", job_resp?.job_descriptor?.name)
        // //         template_details.description = template_details.description.replaceAll("[JOB_TITLE]", job_resp?.job_descriptor?.name)
        // //         template_details.description = template_details.description.replaceAll("[COMPANY_NAME]", job_resp?.provider_descriptor?.name)

        // //         variable_details.job_role = job_resp?.job_descriptor?.name
        // //         variable_details.company_name = job_resp?.provider_descriptor?.name


        // //     }
        // // }
        // //  const notification_history_data = {
        // //         message: template_details.description,
        // //         subject: template_details.subject,
        // //         user_id: core_user_id,
        // //         user_details: core_user_resp,
        // //         // created_at: new Date()
        // //     }
        // //     console.log(notification_history_data)
        // //     // await CreateNotificationHistory(notification_history_data)
        // //     await notificationHistory.createNotificationHistory(global_env.MONGO_DB_URL, global_env.MONGO_DB_NAME, notification_history_data)



        // // -------------- user server settings --------------------




        // const mobileRegex = /^[0-9]{10}$/;
        // const emailRegex = /^[\w-]+(\.[\w-]+)*@[\w-]+(\.[\w-]+)+/;
        // if (template_details?.message_type == "EMAIL" && emailRegex.test(to_email)) {
        //     console.log("email-------------------", to_email);

        //     // const filterQuery_ = {
        //     //     id: core_user_id
        //     // }
        //     // const auth_select_fields = GetUser
        //     // const core_user_resp = await user_model.readUser(GlobalEnv.MONGO_DB_URL, GlobalEnv.MONGO_DB_NAME, filterQuery_, auth_select_fields)

        //     const setting_type_id = await getLookupCodeId('SERVER_SETTING_TYPE', 'EMAIL')
        //     const server_query = {
        //         // company_id:template_details?.company_id,
        //         setting_type_id: setting_type_id,
        //         status: "ACTIVATED",
        //         is_active: true
        //     }
        //     // console.log("server_query",server_query);

        //     // const server_settings_fields = getUserServerSettings
        //     // const user_server_settings_details = await user_server_setting.findOneWithProjection(GlobalEnv.MONGO_DB_URL, GlobalEnv.MONGO_DB_NAME, server_query, server_settings_fields)
        //     const user_server_settings_details: any = await getOne(UserServerSettings, server_query);


        //     // console.log("=====================================0",template_details)
        //     // console.log("user_server_settings_details---------------------",user_server_settings_details)

        //     if (to_email != "" && to_email != null && user_server_settings_details) {

        //         switch (user_server_settings_details?.code) {
        //             case 'MSG91_EMAIL': {
        //                 const msg91_auth_key = user_server_settings_details.sections.flatMap((section: any) => section.fields)
        //                     .find((field: any) => field.env_key === "MSG91_AUTH_KEY")
        //                 const msg91_email_url = user_server_settings_details.sections.flatMap((section: any) => section.fields)
        //                     .find((field: any) => field.env_key === "MSG91_EMAIL_URL")
        //                 const msg91_email = user_server_settings_details.sections.flatMap((section: any) => section.fields)
        //                     .find((field: any) => field.env_key === "MSG91_EMAIL")
        //                 const msg91_domain = user_server_settings_details.sections.flatMap((section: any) => section.fields)
        //                     .find((field: any) => field.env_key === "MSG91_DOMAIN")
        //                 const msg91_from_name = user_server_settings_details.sections.flatMap((section: any) => section.fields)
        //                     .find((field: any) => field.env_key === "MSG91_FROM_NAME")

        //                 let from_email = ""
        //                 let domain = ""
        //                 if (otp != "" || template_name == "ACCOUNT_CREATION") {
        //                     from_email = "no-reply@support.skillsetu.co"
        //                     domain = "support.skillsetu.co"
        //                 } else {
        //                     from_email = msg91_email?.value
        //                     domain = msg91_domain?.value
        //                 }

        //                 await sendEmailUsingMSG91(template_details?.email_template_id, msg91_from_name?.value, from_email, domain, msg91_auth_key?.value, msg91_email_url?.value, to_email, "", variable_details)
        //                 break;
        //             }

        //         }

        //     }

        //     const notification_history_data = {
        //         message: template_details.description,
        //         subject: template_details.subject,
        //         user_id: core_user_id,
        //         lead_id: lead_id,
        //         user_details: core_user_resp,
        //         user_type: notification_user_type
        //         // created_at: new Date()
        //     }
        //     if (otp == "") {
        //         // await notificationHistory.createNotificationHistory(GlobalEnv.MONGO_DB_URL, GlobalEnv.MONGO_DB_NAME, notification_history_data)
        //         await createDocument(NotificationHistory, notification_history_data);
        //     }

        // }
        // else if (template_details?.message_type == "SMS" && mobileRegex.test(to_mobile_number)) {
        //     // const filterQuery_ = {
        //     //     id: core_user_id
        //     // }
        //     // const auth_select_fields = GetUser
        //     // const core_user_resp = await user_model.readUser(GlobalEnv.MONGO_DB_URL, GlobalEnv.MONGO_DB_NAME, filterQuery_, auth_select_fields)
        //     console.log("SMS", otp)
        //     const sms_details = {}

        //     // if(to_mobile_number!=""){
        //     //     sms_details = await  sendSMSUsingMSG91(template_details?.sms_template_id,to_mobile_number, order_id,"","https://logistics.zionmart.in/",otp)
        //     // }
        //     const setting_type_id = await getLookupCodeId('SERVER_SETTING_TYPE', 'SMS')
        //     const server_query = {
        //         // company_id:template_details?.company_id,
        //         setting_type_id: setting_type_id,
        //         status: "ACTIVATED",
        //         is_active: true
        //     }
        //     // const server_settings = getUserServerSettings
        //     // console.log("server_query",server_query);

        //     // const user_server_settings_details = await user_server_setting.getUserServerSettings(GlobalEnv.MONGO_DB_URL, GlobalEnv.MONGO_DB_NAME, server_settings, server_query)
        //     const user_server_settings_details: any = await getOne(UserServerSettings, server_query);
        //     //   console.log("user_server_settings_details",user_server_settings_details);


        //     if (to_mobile_number != "" && to_mobile_number != null && user_server_settings_details) {

        //         // const message = ""
        //         switch (user_server_settings_details?.code) {

        //             case 'MSG91_SMS': {
        //                 const msg91_auth_key = user_server_settings_details.sections.flatMap((section: any) => section.fields)
        //                     .find((field: any) => field.env_key === "MSG91_AUTH_KEY")
        //                 const msg91_url = user_server_settings_details.sections.flatMap((section: any) => section.fields)
        //                     .find((field: any) => field.env_key === "MSG91_URL")
        //                 await sendSMSUsingMSG91(template_details?.sms_template_id, to_mobile_number, msg91_auth_key?.value, msg91_url?.value, "", variable_details)
        //                 break;
        //             }
        //         }

        //     }

        //     const notification_history_data = {
        //         message: template_details.description,
        //         subject: template_details.subject,
        //         user_id: core_user_id,
        //         lead_id: lead_id,
        //         user_details: core_user_resp,
        //         user_type: notification_user_type
        //     }
        //     if (otp == "") {
        //         // await notificationHistory.createNotificationHistory(GlobalEnv.MONGO_DB_URL, GlobalEnv.MONGO_DB_NAME, notification_history_data)
        //         await createDocument(NotificationHistory, notification_history_data);
        //     }
        //     console.log("SMS SENT SUCCESSFULLY ===================>", sms_details)
        // } else {
        //     // const filterQuery_ = {
        //     //     id: core_user_id
        //     // }
        //     // const auth_select_fields = GetUser
        //     // const core_user_resp = await user_model.readUser(GlobalEnv.MONGO_DB_URL, GlobalEnv.MONGO_DB_NAME, filterQuery_, auth_select_fields)
        //     console.log("EMAIL AND SMS OTP :- ", otp, to_mobile_number)

        //     let setting_type_id = await getLookupCodeId('SERVER_SETTING_TYPE', 'SMS')
        //     let server_query = {
        //         // company_id:template_details?.company_id,
        //         setting_type_id: setting_type_id,
        //         status: "ACTIVATED",
        //         is_active: true
        //     }
        //     // console.log(server_query)
        //     // const server_settings = getUserServerSettings
        //     // let user_server_settings_details = await user_server_setting.getUserServerSettings(GlobalEnv.MONGO_DB_URL, GlobalEnv.MONGO_DB_NAME, server_settings, server_query)
        //     let user_server_settings_details: any = await getOne(UserServerSettings, server_query);

        //     //  console.log("user server settings = >",JSON.stringify(user_server_settings_details)) 
        //     // console.log("user_server_settings_details =>",JSON.stringify(user_server_settings_details))
        //     if (to_mobile_number != "" && to_mobile_number != null && user_server_settings_details) {

        //         // const message = ""
        //         switch (user_server_settings_details?.code) {

        //             case 'MSG91_SMS': {
        //                 const msg91_auth_key = user_server_settings_details.sections.flatMap((section: any) => section.fields)
        //                     .find((field: any) => field.env_key === "MSG91_AUTH_KEY")
        //                 const msg91_url = user_server_settings_details.sections.flatMap((section: any) => section.fields)
        //                     .find((field: any) => field.env_key === "MSG91_URL")
        //                 await sendSMSUsingMSG91(template_details?.sms_template_id, to_mobile_number, msg91_auth_key?.value, msg91_url?.value, "", variable_details)
        //                 break;
        //             }
        //         }

        //     }


        //     // let email_details = await GetEmailTemplateSetting(filterQuery)
        //     // if(to_mobile_number!=""){
        //     //     let sms_details = await  sendSMSUsingMSG91(template_details?.sms_template_id,to_mobile_number, order_id,"https://logistics.zionmart.in/",otp)
        //     //     console.log("sms_details == > ",JSON.stringify(sms_details))
        //     // }

        //     setting_type_id = await getLookupCodeId('SERVER_SETTING_TYPE', 'EMAIL')
        //     server_query = {
        //         // company_id:template_details?.company_id,
        //         setting_type_id: setting_type_id,
        //         status: "ACTIVATED",
        //         is_active: true
        //     }

        //     // user_server_settings_details = await user_server_setting.getUserServerSettings(GlobalEnv.MONGO_DB_URL, GlobalEnv.MONGO_DB_NAME, server_settings, server_query)
        //     user_server_settings_details = await getOne(UserServerSettings, server_query);

        //     // console.log("=====================================0",template_details)
        //     if (to_email != "" && to_email != null && user_server_settings_details) {

        //         switch (user_server_settings_details?.code) {
        //             case 'MSG91_EMAIL': {
        //                 const msg91_auth_key = user_server_settings_details.sections.flatMap((section: any) => section.fields)
        //                     .find((field: any) => field.env_key === "MSG91_AUTH_KEY")
        //                 const msg91_email_url = user_server_settings_details.sections.flatMap((section: any) => section.fields)
        //                     .find((field: any) => field.env_key === "MSG91_EMAIL_URL")
        //                 const msg91_email = user_server_settings_details.sections.flatMap((section: any) => section.fields)
        //                     .find((field: any) => field.env_key === "MSG91_EMAIL")
        //                 const msg91_domain = user_server_settings_details.sections.flatMap((section: any) => section.fields)
        //                     .find((field: any) => field.env_key === "MSG91_DOMAIN")
        //                 const msg91_from_name = user_server_settings_details.sections.flatMap((section: any) => section.fields)
        //                     .find((field: any) => field.env_key === "MSG91_FROM_NAME")
        //                 let from_email = ""
        //                 let domain = ""
        //                 if (otp != "" || template_name == "ACCOUNT_CREATION") {
        //                     from_email = "no-reply@tran-scell.com"
        //                     domain = "tran-scell.com"
        //                 } else {
        //                     from_email = msg91_email?.value
        //                     domain = msg91_domain?.value
        //                 }

        //                 await sendEmailUsingMSG91(template_details?.email_template_id, msg91_from_name?.value, from_email, domain, msg91_auth_key?.value, msg91_email_url?.value, to_email, "", variable_details)
        //                 break;
        //             }

        //         }

        //     }
        //     //notification history - final desc, final sub
        //     // to_email = "kausic.m@adya.ai"
        //     // if(to_email!=""){
        //     //     await SendEmailBasedOnServerSettings(email_details?.host_name, email_details?.port, email_details?.user_name, email_details?.password, to_email,template_details?.subject, template_details?.description)
        //     // }


        //     const notification_history_data = {
        //         message: template_details.description,
        //         subject: template_details.subject,
        //         user_id: core_user_id,
        //         lead_id: lead_id,
        //         user_details: core_user_resp,
        //         user_type: notification_user_type
        //         // created_at: new Date()
        //     }
        //     if (otp == "") {
        //         // await notificationHistory.createNotificationHistory(GlobalEnv.MONGO_DB_URL, GlobalEnv.MONGO_DB_NAME, notification_history_data)
        //         await createDocument(NotificationHistory, notification_history_data);
        //     }
        // }
    }
    catch (err) {
        console.log("error =========>>>>", err)
    }
}
export { SendEmailOrSMS }
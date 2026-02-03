import {
    NotificationHistory, NotificationTemplate, User, UserServerSettings,
    sendSMSUsingMSG91, sendEmailUsingMSG91,

    getOne, createDocument,
    ScellcareLead, Payout, SalesExecutive, Pregen
} from '@transcell-backend/shared-utils'
// import { GetNotificationTemplate } from "../../../controllers/notification_template/dto";
// import { GetUser } from "../../../controllers/auth/dto";
// import { CourseOrderDetail } from "../../../controllers/course/dto";
// import { jobDetail } from "../../../controllers/jobs/dto";
// import { getUserServerSettings } from "../../../controllers/server_settings/dto";
import { getLookupCodeId } from "./getlookupcodeid"
// import { GlobalEnv } from "../../../config/env";

// const notificationTemplate = NotificationTemplate.getInstance();
// const user_model = User.getInstance();
// const course_model = CourseOrder.getInstance();
// const job_model = Jobs.getInstance();
// const notificationHistory = NotificationHistory.getInstance();
// const user_server_setting = UserServerSettings.getInstance();


// ---------------------------------------------------------------------------
// Common template variable config (for both MSG91 SMS and template subject/description)
// ---------------------------------------------------------------------------

// Mapping structure (similar to Untitled-4):
// {
//   TEMPLATE_NAME: {
//     TEMPLATE_PLACEHOLDER: "msg91VarName"
//   }
// }
//
// - TEMPLATE_PLACEHOLDER is the token used in subjects/descriptions: [TEMPLATE_PLACEHOLDER]
// - msg91VarName is the variable name expected by MSG91 (##msg91VarName## in SMS template)
// - Internal variable object (`variable_details`) is assumed to use snake_case version
//   of TEMPLATE_PLACEHOLDER (e.g. USER_NAME -> user_name, TRANSACTION_ID -> transaction_id).

const MESSAGE_VARIABLES: Record<string, Record<string, string>> = {
    LOGIN_OTP: {
        USER_NAME: "name",
        OTP: "number",
    },
    CLIENT_PAYMENT_PAID: {
        CLIENT_NAME: "name",
        TRANSACTION_ID: "alphanumeric",
        AMOUNT: "number",
        CATEGORY: "name2",
    },
    SALES_HEAD_APPROVAL_REJECTED: {
        CLIENT_NAME: "name",
        PACKAGE_TYPE: "name2",
        AMOUNT: "number1",
        APPROVED_AMOUNT: "number2",
    },
    PAYMENT_PAID: {
        USER_NAME: "name",
        TRANSACTION_ID: "alphanumeric",
        AMOUNT: "number",
        CATEGORY: "name2",
    },
    PARAMEDIC_ASSIGNMENT: {
        PARAMEDIC_USER_NAME: "name",
        PARAMEDIC_CLIENT_NAME: "name2",
        CLIENT_UNIQUE_ID: "alphanumric",
        PARAMEDIC_NAME: "name3",
        PARAMEDIC_HOSPITAL_NAME: "name4",
    },
    CLIENT_PARAMEDIC_ASSIGNMENT: {
        CLIENT_NAME: "name",
        PARAMEDIC_NAME: "name2",
        PARAMEDIC_HOSPITAL_NAME: "name3",
        CLIENT_UNIQUE_ID: "alphanumeric",
    },
    SAMPLE_COLLECTION_SCHEDULED: {
        USER_NAME: "name",
        CLIENT_NAME: "name2",
        CLIENT_UNIQUE_ID: "alphanumeric",
    },
    CLIENT_SAMPLE_COLLECTION_SCHEDULED: {
        CLIENT_NAME: "name",
        CLIENT_UNIQUE_ID: "alphanumeric",
    },
    REPORT_GENERATED: {
        USER_NAME: "name",
        CLIENT_NAME: "name2",
        CLIENT_UNIQUE_ID: "alphanumeric",
        TECHNICAL_REPORT_URL: "url",
    },
    CLIENT_REPORT_GENERATED: {
        CLIENT_NAME: "name",
        CLIENT_UNIQUE_ID: "alphanumeric",
        TECHNICAL_REPORT_URL: "url",
    }
};

// Allow OTP alias to reuse LOGIN_OTP mapping
MESSAGE_VARIABLES["OTP"] = MESSAGE_VARIABLES["LOGIN_OTP"];

// Convert a template placeholder key like "USER_NAME" or "TRANSACTION_ID"
// into the internal key used in variable_details ("user_name", "transaction_id", etc.).
const toInternalKeyFromPlaceholder = (placeholder: string): string => {
    return placeholder
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "_")
        .replace(/^_+|_+$/g, "");
};

// Apply MESSAGE_VARIABLES mapping to replace placeholders in a given text
// e.g. "[USER_NAME]" -> variable_details.user_name, "[AMOUNT]" -> variable_details.amount, etc.
// const applyTemplateVariablesToText = (
//     templateName: any,
//     text: string,
//     variable_details: any
// ): string => {
//     if (!text) return text;

//     const tName = (templateName || "").toUpperCase();
//     const config = MESSAGE_VARIABLES[tName];

//     if (!config) return text;

//     let updated = text;

//     Object.keys(config).forEach((placeholder) => {
//         const internalKey = toInternalKeyFromPlaceholder(placeholder);
//         const value = variable_details?.[internalKey];

//         if (value !== undefined && value !== null) {
//             const token = `[${placeholder}]`;
//             updated = updated.replaceAll(token, String(value));
//         }
//     });

//     return updated;
// };

// Apply MESSAGE_VARIABLES mapping to replace MSG91 placeholders (##name##, ##number##, etc.)
// in SMS descriptions with actual values from variable_details
const applySMSVariablesToText = (
    templateName: any,
    text: string,
    variable_details: any
): string => {
    if (!text) return text;

    const tName = (templateName || "").toUpperCase();
    const config = MESSAGE_VARIABLES[tName];

    if (!config) return text;

    let updated = text;

    Object.entries(config).forEach(([placeholder, msg91VarName]) => {
        const internalKey = toInternalKeyFromPlaceholder(placeholder);
        const value = variable_details?.[internalKey];

        if (value !== undefined && value !== null) {
            // Replace ##msg91VarName## format (e.g., ##name##, ##name2##, ##alphanumeric##)
            const msg91Token = `##${msg91VarName}##`;
            updated = updated.replaceAll(msg91Token, String(value));
        }
    });

    return updated;
};

// Build MSG91 SMS variables (name, number, alphanumeric, etc.) based on
// MESSAGE_VARIABLES config so that the same mapping is shared with template texts.
const buildSMSVariablesFromConfig = (
    template_name: any,
    variable_details: any
) => {
    const tName = (template_name || "").toUpperCase();
    const config = MESSAGE_VARIABLES[tName];

    // If we don't have explicit mapping, just forward whatever keys were provided
    if (!config) {
        return { ...variable_details };
    }

    const recipientVars: any = {};

    Object.entries(config).forEach(([placeholder, msg91VarName]) => {
        const internalKey = toInternalKeyFromPlaceholder(placeholder);
        const value = variable_details?.[internalKey];

        if (value !== undefined && value !== null) {
            recipientVars[msg91VarName] = value;
        }
    });

    return recipientVars;
};


const SendEmailOrSMS = async (
    template_name: any,
    notification_user_type: any,
    core_user_id = 0,
    lead_id = 0,
    pregen_id = 0,
    otp = "",
    initialVariableDetails: any = {}
) => {
    try {
        console.log("SendEmailOrSMS Called ==================>", template_name, notification_user_type, core_user_id, lead_id, otp, initialVariableDetails)
        const mobileRegex = /^[0-9]{10}$/;
        const emailRegex = /^[\w-]+(\.[\w-]+)*@[\w-]+(\.[\w-]+)+/;
        // Base variable details used for both EMAIL and SMS templates.
        // Merge in any caller-provided values (amount, transaction_id, etc.).
        const variable_details: any = {
            otp: otp,
            app_name: "Transcell Biosciences",
            valid_min: "5",
            template_name,
            ...initialVariableDetails
        }
        let to_email = ""
        let to_mobile_number = ""

        const filterQuery = {
            $and: [
                {
                    "template_category": template_name
                },
                {
                    is_active: true
                }
            ]
        }
        console.log("Filter Query", filterQuery)
        // let resp = await GetNotificationTemplate(filterQuery)
        // const select_fields = GetNotificationTemplate
        // const resp = await notificationTemplate.findOneWithProjection(GlobalEnv.MONGO_DB_URL, GlobalEnv.MONGO_DB_NAME, filterQuery, select_fields)
        const resp = await getOne(NotificationTemplate, filterQuery);
        console.log("Notification Template Resp ====>>>", resp)

        if (!resp) {
            return
        }
        const template_details = JSON.parse(JSON.stringify(resp))
        // let user_data = {}
        console.log("user id == ", core_user_id)
        // if (template_name == "ACCOUNT_CREATION") {
        //     variable_details.welcome = true
        // }

        let core_user_resp: any = {}

        if (core_user_id != 0) {
            if (notification_user_type === 'ADMIN_SALES_EXECUTIVE') {
                console.log("Fetching Sales Executive details for user id:", core_user_id)
                const user_query = {
                    id: core_user_id
                }
                const sales_executive_resp: any = await getOne(SalesExecutive, user_query);
                if (sales_executive_resp) {
                    // user_data = core_user_resp
                    to_email = sales_executive_resp?.email_address
                    to_mobile_number = sales_executive_resp?.primary_phone

                    variable_details.user_name =
                        sales_executive_resp.full_name !== ''
                            ? sales_executive_resp.full_name
                            : sales_executive_resp?.email_address !== ''
                                ? sales_executive_resp.email_address
                                : sales_executive_resp.primary_phone;

                    // Apply common mapping for [USER_NAME], [OTP], etc. based on MESSAGE_VARIABLES
                    template_details.subject = applySMSVariablesToText(
                        template_name,
                        template_details.subject,
                        variable_details
                    );
                    template_details.description = applySMSVariablesToText(
                        template_name,
                        template_details.description,
                        variable_details
                    );

                    template_details.sms_description = applySMSVariablesToText(
                        template_name,
                        template_details.sms_description,
                        variable_details
                    );
                }
            } else {
                const user_query = {
                    id: core_user_id
                }

                // let core_user_resp = await get_core_user(filterQuery)
                // const select_fields = GetUser
                // core_user_resp = await user_model.readUser(GlobalEnv.MONGO_DB_URL, GlobalEnv.MONGO_DB_NAME, filterQuery, select_fields)
                core_user_resp = await getOne(User, user_query);

                if (core_user_resp) {
                    // user_data = core_user_resp
                    to_email = core_user_resp?.email
                    to_mobile_number = core_user_resp?.mobile_number

                    // Base user_name for all templates
                    variable_details.user_name =
                        core_user_resp.first_name + (core_user_resp.last_name ? ' ' + core_user_resp.last_name : '')
                            ? core_user_resp.first_name + (core_user_resp.last_name ? ' ' + core_user_resp.last_name : '')
                            : core_user_resp?.email !== ''
                                ? core_user_resp.email
                                : core_user_resp.mobile_number;

                    // Apply common mapping for [USER_NAME], [OTP], etc. based on MESSAGE_VARIABLES
                    template_details.subject = applySMSVariablesToText(
                        template_name,
                        template_details.subject,
                        variable_details
                    );
                    template_details.description = applySMSVariablesToText(
                        template_name,
                        template_details.description,
                        variable_details
                    );

                    template_details.sms_description = applySMSVariablesToText(
                        template_name,
                        template_details.sms_description,
                        variable_details
                    );

                    // Handle [APP_NAME] specifically (comes from variable_details.app_name)

                }
            }
        }



        if (lead_id != 0) {
            const filterQuery = {
                id: lead_id
            }

            const lead_resp: any = await getOne(ScellcareLead, filterQuery);
            if (lead_resp) {
                if (notification_user_type === 'SCELLCARE_LEAD') {
                    to_mobile_number = lead_resp?.mobile_number
                } else if (notification_user_type === 'PARAMEDIC' && mobileRegex.test(lead_resp?.paramedic_details?.contact_number_1)) {
                    to_mobile_number = lead_resp?.paramedic_details?.contact_number_1
                }
                // For SCELLCARE flows, the "user name" is the mother's name
                const scellcareName =
                    lead_resp?.mother_name ||
                    core_user_resp?.first_name ||
                    core_user_resp?.email ||
                    core_user_resp?.mobile_number;

                // Common SCELLCARE variables
                variable_details.user_name = variable_details.user_name || scellcareName;
                variable_details.client_name = scellcareName || variable_details.client_name;
                variable_details.paramedic_user_name = lead_resp?.paramedic_details?.paramedic_name;
                variable_details.client_unique_id = lead_resp?.client_unique_id;
                variable_details.paramedic_name = lead_resp?.paramedic_details?.paramedic_name;
                variable_details.paramedic_client_name = lead_resp?.mother_name;
                variable_details.paramedic_hospital_name = lead_resp?.paramedic_details?.hospital_name;
                variable_details.category = lead_resp?.payment_package;
                let technical_report_link = "report link"
                variable_details.technical_report_url = technical_report_link
                // variable_details.technical_report_url = lead_resp?.technical_report_link;

                // PARAMEDIC_ASSIGNMENT: user_name = mother_name, client_name = mother_name,
                // client_unique_id = client_unique_id, paramedic_name and hospital_name from paramedic_details
                if (template_name === "PARAMEDIC_ASSIGNMENT") {
                }

                // Fetch payout data once for SCELLCARE client (if available)
                let payout_data: any = await getOne(Payout, {
                    created_by_id: lead_id,
                    category: "SCELLCARE",
                    payment_status: "PAID"
                });
                console.log("Payout Data ==================>", payout_data)

                // SALES_HEAD_APPROVAL_REJECTED:
                // amount = package_amount_requested, approved_amount = package_amount
                // if (template_name === "SALES_HEAD_APPROVAL_REJECTED") {
                //     variable_details.package_type = lead_resp?.payment_package;
                //     variable_details.amount = lead_resp?.package_amount_requested;
                //     variable_details.approved_amount = lead_resp?.package_amount;
                // }




                // Apply common mapping for SCELLCARE email subject/description
                // using MESSAGE_VARIABLES (USER_NAME, TRANSACTION_ID, AMOUNT, CATEGORY, etc.).
                template_details.subject = applySMSVariablesToText(
                    template_name,
                    template_details.subject,
                    variable_details
                );
                template_details.description = applySMSVariablesToText(
                    template_name,
                    template_details.description,
                    variable_details
                );
                // Apply MSG91 format replacements (##name##, ##name2##, etc.) for SMS description
                template_details.sms_description = applySMSVariablesToText(
                    template_name,
                    template_details.sms_description,
                    variable_details
                );



                console.log("Template Details ==================>", template_details.sms_description)

                // For SCELLCARE client payouts, also keep email subject/description in sync
                // if (payout_data) {
                //     const paidAmountText = String(payout_data.amount / 100);

                //     template_details.subject = template_details.subject.replaceAll("[CATEGORY]", 'SCELLCARE');
                //     template_details.subject = template_details.subject.replaceAll("[PAID_AMOUNT]", paidAmountText);
                //     template_details.subject = template_details.subject.replaceAll("[TRANSACTION_ID]", payout_data.payment_transaction_id);

                //     template_details.description = template_details.description.replaceAll("[PAID_AMOUNT]", paidAmountText);
                //     template_details.description = template_details.description.replaceAll("[CATEGORY]", 'SCELLCARE');
                //     template_details.description = template_details.description.replaceAll("[TRANSACTION_ID]", payout_data?.payment_transaction_id);
                // }

                // variable_details.course_name = lead_resp?.course_descriptor?.name
            }
        }

        if (pregen_id != 0) {
            const filterQuery = {
                id: pregen_id
            }

            const prgegen_resp: any = await getOne(Pregen, filterQuery);
            if (prgegen_resp) {
                if (notification_user_type === 'PREGEN') {
                    to_mobile_number = prgegen_resp?.mobile_number
                }
                to_email = prgegen_resp?.email
                to_mobile_number = prgegen_resp?.mobile_number

                variable_details.user_name =
                    prgegen_resp.first_name + (prgegen_resp.last_name ? ' ' + prgegen_resp.last_name : '')
                        ? prgegen_resp.first_name + (prgegen_resp.last_name ? ' ' + prgegen_resp.last_name : '')    
                        : prgegen_resp?.email_address !== ''
                            ? prgegen_resp.email_address
                            : prgegen_resp?.mobile_number;
                // Apply common mapping for [USER_NAME], [OTP], etc. based on MESSAGE_VARIABLES
                template_details.subject = applySMSVariablesToText(
                    template_name,
                    template_details.subject,
                    variable_details
                );
                template_details.description = applySMSVariablesToText(
                    template_name,
                    template_details.description,
                    variable_details
                );

                template_details.sms_description = applySMSVariablesToText(
                    template_name,
                    template_details.sms_description,
                    variable_details
                );
            }
        }


        // -------------- user server settings --------------------


        if (template_details?.message_type == "EMAIL" && emailRegex.test(to_email)) {
            console.log("email-------------------", to_email);

            // const filterQuery_ = {
            //     id: core_user_id
            // }
            // const auth_select_fields = GetUser
            // const core_user_resp = await user_model.readUser(GlobalEnv.MONGO_DB_URL, GlobalEnv.MONGO_DB_NAME, filterQuery_, auth_select_fields)

            const setting_type_id = await getLookupCodeId('SERVER_SETTING_TYPE', 'EMAIL')
            const server_query = {
                // company_id:template_details?.company_id,
                setting_type_id: setting_type_id,
                status: "ACTIVATED",
                is_active: true
            }
            // console.log("server_query",server_query);

            // const server_settings_fields = getUserServerSettings
            // const user_server_settings_details = await user_server_setting.findOneWithProjection(GlobalEnv.MONGO_DB_URL, GlobalEnv.MONGO_DB_NAME, server_query, server_settings_fields)
            const user_server_settings_details: any = await getOne(UserServerSettings, server_query);


            // console.log("=====================================0",template_details)
            // console.log("user_server_settings_details---------------------",user_server_settings_details)

            if (to_email != "" && to_email != null && user_server_settings_details) {

                switch (user_server_settings_details?.code) {
                    case 'MSG91_EMAIL': {
                        const msg91_auth_key = user_server_settings_details.sections.flatMap((section: any) => section.fields)
                            .find((field: any) => field.env_key === "MSG91_AUTH_KEY")
                        const msg91_email_url = user_server_settings_details.sections.flatMap((section: any) => section.fields)
                            .find((field: any) => field.env_key === "MSG91_EMAIL_URL")
                        const msg91_email = user_server_settings_details.sections.flatMap((section: any) => section.fields)
                            .find((field: any) => field.env_key === "MSG91_EMAIL")
                        const msg91_domain = user_server_settings_details.sections.flatMap((section: any) => section.fields)
                            .find((field: any) => field.env_key === "MSG91_DOMAIN")
                        const msg91_from_name = user_server_settings_details.sections.flatMap((section: any) => section.fields)
                            .find((field: any) => field.env_key === "MSG91_FROM_NAME")

                        let from_email = ""
                        let domain = ""
                        if (otp != "" || template_name == "ACCOUNT_CREATION") {
                            from_email = "no-reply@support.skillsetu.co"
                            domain = "support.skillsetu.co"
                        } else {
                            from_email = msg91_email?.value
                            domain = msg91_domain?.value
                        }

                        await sendEmailUsingMSG91(template_details?.email_template_id, msg91_from_name?.value, from_email, domain, msg91_auth_key?.value, msg91_email_url?.value, to_email, "", variable_details)
                        break;
                    }

                }

            }

            const notification_history_data = {
                message: template_details.description,
                subject: template_details.subject,
                user_id: core_user_id,
                lead_id: lead_id,
                pregen_id: pregen_id,
                user_details: core_user_resp,
                user_type: notification_user_type
                // created_at: new Date()
            }
            if (otp == "") {
                // await notificationHistory.createNotificationHistory(GlobalEnv.MONGO_DB_URL, GlobalEnv.MONGO_DB_NAME, notification_history_data)
                try {
                    await createDocument(NotificationHistory, notification_history_data);
                } catch (err: any) {
                    // Ignore duplicate key errors on auto-incremented id
                    if (!(err && err.code === 11000)) {
                        throw err;
                    }
                }
            }

        }
        else if (template_details?.message_type == "SMS" && mobileRegex.test(to_mobile_number)) {
            // const filterQuery_ = {
            //     id: core_user_id
            // }
            // const auth_select_fields = GetUser
            // const core_user_resp = await user_model.readUser(GlobalEnv.MONGO_DB_URL, GlobalEnv.MONGO_DB_NAME, filterQuery_, auth_select_fields)
            console.log("SMS", otp)
            const sms_details = {}

            // if(to_mobile_number!=""){
            //     sms_details = await  sendSMSUsingMSG91(template_details?.sms_template_id,to_mobile_number, order_id,"","https://logistics.zionmart.in/",otp)
            // }
            const setting_type_id = await getLookupCodeId('SERVER_SETTING_TYPE', 'SMS')
            const server_query = {
                // company_id:template_details?.company_id,
                setting_type_id: setting_type_id,
                status: "ACTIVATED",
                is_active: true
            }
            // const server_settings = getUserServerSettings
            // console.log("server_query",server_query);

            // const user_server_settings_details = await user_server_setting.getUserServerSettings(GlobalEnv.MONGO_DB_URL, GlobalEnv.MONGO_DB_NAME, server_settings, server_query)
            const user_server_settings_details: any = await getOne(UserServerSettings, server_query);
            //   console.log("user_server_settings_details",user_server_settings_details);


            if (to_mobile_number != "" && to_mobile_number != null && user_server_settings_details) {

                // const message = ""
                switch (user_server_settings_details?.code) {

                    case 'MSG91_SMS': {
                        const msg91_auth_key = user_server_settings_details.sections.flatMap((section: any) => section.fields)
                            .find((field: any) => field.env_key === "MSG91_AUTH_KEY")
                        const msg91_url = user_server_settings_details.sections.flatMap((section: any) => section.fields)
                            .find((field: any) => field.env_key === "MSG91_URL")
                        const smsVars = buildSMSVariablesFromConfig(template_name, variable_details);
                        await sendSMSUsingMSG91(template_details?.sms_template_id, to_mobile_number, msg91_auth_key?.value, msg91_url?.value, "", smsVars)
                        break;
                    }
                }

            }

            const notification_history_data = {
                message: template_details.sms_description,
                subject: template_details.subject,
                user_id: core_user_id,
                lead_id: lead_id,
                pregen_id: pregen_id,
                user_details: core_user_resp,
                user_type: notification_user_type
            }
            if (otp == "") {
                // await notificationHistory.createNotificationHistory(GlobalEnv.MONGO_DB_URL, GlobalEnv.MONGO_DB_NAME, notification_history_data)
                try {
                    await createDocument(NotificationHistory, notification_history_data);
                } catch (err: any) {
                    // Ignore duplicate key errors on auto-incremented id
                    if (!(err && err.code === 11000)) {
                        throw err;
                    }
                }
            }
            console.log("SMS SENT SUCCESSFULLY ===================>", sms_details)
        } else {
            // const filterQuery_ = {
            //     id: core_user_id
            // }
            // const auth_select_fields = GetUser
            // const core_user_resp = await user_model.readUser(GlobalEnv.MONGO_DB_URL, GlobalEnv.MONGO_DB_NAME, filterQuery_, auth_select_fields)
            console.log("EMAIL AND SMS OTP :- ", otp, to_mobile_number)

            let setting_type_id = await getLookupCodeId('SERVER_SETTING_TYPE', 'SMS')
            let server_query = {
                // company_id:template_details?.company_id,
                setting_type_id: setting_type_id,
                status: "ACTIVATED",
                is_active: true
            }
            // console.log(server_query)
            // const server_settings = getUserServerSettings
            // let user_server_settings_details = await user_server_setting.getUserServerSettings(GlobalEnv.MONGO_DB_URL, GlobalEnv.MONGO_DB_NAME, server_settings, server_query)
            let user_server_settings_details: any = await getOne(UserServerSettings, server_query);

            //  console.log("user server settings = >",JSON.stringify(user_server_settings_details)) 
            // console.log("user_server_settings_details =>",JSON.stringify(user_server_settings_details))
            if (to_mobile_number != "" && to_mobile_number != null && user_server_settings_details) {

                // const message = ""
                switch (user_server_settings_details?.code) {

                    case 'MSG91_SMS': {
                        const msg91_auth_key = user_server_settings_details.sections.flatMap((section: any) => section.fields)
                            .find((field: any) => field.env_key === "MSG91_AUTH_KEY")
                        const msg91_url = user_server_settings_details.sections.flatMap((section: any) => section.fields)
                            .find((field: any) => field.env_key === "MSG91_URL")
                        const smsVars = buildSMSVariablesFromConfig(template_name, variable_details);
                        await sendSMSUsingMSG91(template_details?.sms_template_id, to_mobile_number, msg91_auth_key?.value, msg91_url?.value, "", smsVars)
                        break;
                    }
                }

            }


            // let email_details = await GetEmailTemplateSetting(filterQuery)
            // if(to_mobile_number!=""){
            //     let sms_details = await  sendSMSUsingMSG91(template_details?.sms_template_id,to_mobile_number, order_id,"https://logistics.zionmart.in/",otp)
            //     console.log("sms_details == > ",JSON.stringify(sms_details))
            // }

            setting_type_id = await getLookupCodeId('SERVER_SETTING_TYPE', 'EMAIL')
            server_query = {
                // company_id:template_details?.company_id,
                setting_type_id: setting_type_id,
                status: "ACTIVATED",
                is_active: true
            }

            // user_server_settings_details = await user_server_setting.getUserServerSettings(GlobalEnv.MONGO_DB_URL, GlobalEnv.MONGO_DB_NAME, server_settings, server_query)
            user_server_settings_details = await getOne(UserServerSettings, server_query);

            // console.log("=====================================0",template_details)
            if (to_email != "" && to_email != null && user_server_settings_details) {

                switch (user_server_settings_details?.code) {
                    case 'MSG91_EMAIL': {
                        const msg91_auth_key = user_server_settings_details.sections.flatMap((section: any) => section.fields)
                            .find((field: any) => field.env_key === "MSG91_AUTH_KEY")
                        const msg91_email_url = user_server_settings_details.sections.flatMap((section: any) => section.fields)
                            .find((field: any) => field.env_key === "MSG91_EMAIL_URL")
                        const msg91_email = user_server_settings_details.sections.flatMap((section: any) => section.fields)
                            .find((field: any) => field.env_key === "MSG91_EMAIL")
                        const msg91_domain = user_server_settings_details.sections.flatMap((section: any) => section.fields)
                            .find((field: any) => field.env_key === "MSG91_DOMAIN")
                        const msg91_from_name = user_server_settings_details.sections.flatMap((section: any) => section.fields)
                            .find((field: any) => field.env_key === "MSG91_FROM_NAME")
                        let from_email = ""
                        let domain = ""
                        if (otp != "" || template_name == "ACCOUNT_CREATION") {
                            from_email = "no-reply@tran-scell.com"
                            domain = "tran-scell.com"
                        } else {
                            from_email = msg91_email?.value
                            domain = msg91_domain?.value
                        }

                        await sendEmailUsingMSG91(template_details?.email_template_id, msg91_from_name?.value, from_email, domain, msg91_auth_key?.value, msg91_email_url?.value, to_email, "", variable_details)
                        break;
                    }

                }

            }
            //notification history - final desc, final sub
            // to_email = "kausic.m@adya.ai"
            // if(to_email!=""){
            //     await SendEmailBasedOnServerSettings(email_details?.host_name, email_details?.port, email_details?.user_name, email_details?.password, to_email,template_details?.subject, template_details?.description)
            // }


            const notification_history_data = {
                message: template_details.description,
                subject: template_details.subject,
                user_id: core_user_id,
                lead_id: lead_id,
                pregen_id: pregen_id,
                user_details: core_user_resp,
                user_type: notification_user_type
                // created_at: new Date()
            }
            if (otp == "") {
                // await notificationHistory.createNotificationHistory(GlobalEnv.MONGO_DB_URL, GlobalEnv.MONGO_DB_NAME, notification_history_data)
                try {
                    await createDocument(NotificationHistory, notification_history_data);
                } catch (err: any) {
                    // Ignore duplicate key errors on auto-incremented id
                    if (!(err && err.code === 11000)) {
                        throw err;
                    }
                }
            }
        }
    }
    catch (err) {
        console.log("error =========>>>>", err)
    }
}
export { SendEmailOrSMS }
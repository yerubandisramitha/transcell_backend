import {
    NotificationHistory, NotificationTemplate, User, UserServerSettings,
    sendSMSUsingMSG91, sendEmailUsingMSG91,

    getOne, createDocument,
    ScellcareLead, Payout, SalesExecutive, Pregen, Transvidan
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
    WELCOME_SCELLCARE: {
        USER_NAME: "name",
    },
    CLIENT_PAYMENT_PAID: {
        CLIENT_NAME: "name",
        TRANSACTION_ID: "alphanumeric",
        AMOUNT: "number",
        CATEGORY: "name2",
    },
    SALES_HEAD_APPROVAL_REQUEST:{
        USER_NAME: "name",
        PACKAGE_TYPE: "type",
        AMOUNT: "number1",
        REQUESTED_AMOUNT: "number2",
    },
    SALES_HEAD_APPROVAL:{
        CLIENT_NAME: "name",
        PACKAGE_TYPE: "package",
        AMOUNT: "number",
        REQUESTED_AMOUNT: "number2",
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
    },
    SCHEDULE_APPOINTMENT_SALES_EXECUTIVE: {
        SALES_PERSON_NAME: "name1",
        DATE: "date",
        TIME: "time",
        USER_NAME: "name2",
        SALES_EXECUTIVE_NUMBER: "number",
    },
    SCHEDULE_APPOINTMENT_CLIENT: {
        USER_NAME: "name",
        DATE: "date",
        TIME: "time",
        SALES_PERSON_NAME: "name2",
        SALES_EXECUTIVE_NUMBER: "number",
    }
};

const EMAIL_VARIABLES : Record<string, Record<string, string>> = {
    LOGIN_OTP: {
        USER_NAME: "USER_NAME",
         OTP:"OTP",
        CURRENT_YEAR: "year",
        USER_EMAIL: "USER_EMAIL"
    },
    WELCOME_SCELLCARE: {},
    PREGEN_TRANSVIDHAN_WELCOME: {
        USER_NAME: "name",
        FULL_NAME: "VAR1"
    },
    SALES_HEAD_APPROVAL_REQUEST:{
        USER_NAME: "USER_NAME",
        PACKAGE_TYPE: "PACKAGE_TYPE",
        PACKAGE_AMOUNT: "PACKAGE_AMOUNT",
        REQUESTED_AMOUNT: "REQUESTED_AMOUNT",
    },
    SALES_HEAD_APPROVAL:{
        CLIENT_NAME: "USER_NAME",
        PACKAGE_TYPE: "PACKAGE_TYPE",
        AMOUNT: "PACKAGE_AMOUNT",
        REQUESTED_AMOUNT: "APPROVED_AMOUNT",
    },
    SALES_HEAD_APPROVAL_REJECTED: {
        CLIENT_NAME: "USER_NAME",
        PACKAGE_TYPE: "PACKAGE_TYPE",
        AMOUNT: "PACKAGE_AMOUNT",
        REQUESTED_AMOUNT: "APPROVED_AMOUNT",
    },
    CLIENT_PAYMENT_PAID: {
        CLIENT_NAME:"USER_NAME",
        TRANSACTION_ID:"TRANSACTION_ID",
        AMOUNT:"AMOUNT",
        CATEGORY:"CATEGORY",
        CURRENT_YEAR:"YEAR"
    },
    PAYMENT_PAID: {
        CLIENT_NAME:"USER_NAME",
        TRANSACTION_ID:"TRANSACTION_ID",
        AMOUNT:"AMOUNT",
        CATEGORY:"CATEGORY",
        CURRENT_YEAR:"currentYear"
    },
    PARAMEDIC_ASSIGNMENT: {
        PARAMEDIC_NAME: "USER_NAME",
        PARAMEDIC_CLIENT_NAME: "CLIENT_NAME",
        CLIENT_UNIQUE_ID: "CLIENT_UNIQUE_ID",
        PARAMEDIC_USER_NAME: "PARAMEDIC_NAME",
        PARAMEDIC_HOSPITAL_NAME: "HOSPITAL_NAME"
    },
    CLIENT_PARAMEDIC_ASSIGNMENT: {
        CLIENT_NAME: "USER_NAME",
        PARAMEDIC_NAME: "PARAMEDIC_NAME",
        PARAMEDIC_HOSPITAL_NAME: "HOSPITAL_NAME",
        CLIENT_UNIQUE_ID: "CLIENT_UNIQUE_ID",
        CURRENT_YEAR:"year"
    },
    SAMPLE_COLLECTION_SCHEDULED: {
        USER_NAME: "USER_NAME",
        CLIENT_NAME: "CLIENT_NAME",
        CLIENT_UNIQUE_ID: "CLIENT_UNIQUE_ID",
        CTA_LINK: "",
        CURRENT_YEAR: "currentYear"
    },
    CLIENT_SAMPLE_COLLECTION_SCHEDULED: {
        CLIENT_NAME: "USER_NAME",
        CLIENT_UNIQUE_ID: "CLIENT_UNIQUE_ID",
        CURRENT_YEAR: "year"
    },
    REPORT_GENERATED: {
        USER_NAME: "USER_NAME",
        CLIENT_NAME: "CLIENT_NAME",
        CLIENT_UNIQUE_ID: "CLIENT_UNIQUE_ID",
        TECHNICAL_REPORT_URL: "REPORT_LINK",
        CURRENT_YEAR: "year"
    },
    SCHEDULE_APPOINTMENT_CLIENT: {
        USER_NAME: "USER_NAME",
        DATE: "Date",
        TIME: "time",
        SALES_PERSON_NAME: "Sales_person_Name",
        SALES_EXECUTIVE_NUMBER: "Number"
    },
    SCHEDULE_APPOINTMENT_SALES_EXECUTIVE: {
        SALES_PERSON_NAME: "SALES_PERSON_NAME",
        DATE: "Date",
        TIME: "time",
        USER_NAME: "USER_NAME",
        NUMBER: "Number"
    },
    CLIENT_REPORT_GENERATED: {
        CLIENT_NAME: "USER_NAME",
        CLIENT_UNIQUE_ID: "CLIENT_UNIQUE_ID",
        TECHNICAL_REPORT_URL: "REPORT_LINK",
        CURRENT_YEAR: "year"
    },
}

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


// Build MSG91 EMAIL variables based on EMAIL_VARIABLES config.
// This maps internal variable_details (user_name, client_name, otp, etc.)
// and caller-provided initialVariableDetails to the actual MSG91 variable
// names expected by the email template (USER_NAME, TRANSACTION_ID, year, etc.).
const buildEmailVariablesFromConfig = (
    template_name: any,
    variable_details: any,
    initialVariableDetails: any
) => {
    const tName = (template_name || "").toUpperCase();
    const config = EMAIL_VARIABLES[tName];

    const result: any = {};

    if (config) {
        Object.entries(config).forEach(([placeholder, msg91VarName]) => {
            const internalKey = toInternalKeyFromPlaceholder(placeholder);

            const value =
                variable_details?.[internalKey] ??
                initialVariableDetails?.[internalKey] ??
                variable_details?.[msg91VarName] ??
                initialVariableDetails?.[msg91VarName];

            if (value !== undefined && value !== null) {
                result[msg91VarName] = value;
            }
        });
    }

    // Also forward any extra caller-provided fields so they are available
    // to the template even if not explicitly listed in EMAIL_VARIABLES.
    if (initialVariableDetails) {
        Object.entries(initialVariableDetails).forEach(([key, value]) => {
            if (value !== undefined && value !== null && result[key] === undefined) {
                (result as any)[key] = value;
            }
        });
    }

    return result;
};


const SendEmailOrSMS = async (
    template_name: any,
    notification_user_type: any,
    core_user_id = 0,
    lead_id = 0,
    pregen_id = 0,
    transvidhan_id = 0,
    otp = "",
    initialVariableDetails: any = {}
) => {
    try {
        // await sendEmailUsingMSG91("template_11_02_2026_14_02", "transcell", "no-reply@mail.transcellform.com", "mail.transcellform.com", "476333Asm73qck690b124eP1", "https://control.msg91.com/api/v5/email/send", "sramitha.yerubandi@adya.ai", "", {})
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
                    to_email = lead_resp?.email
                } else if (notification_user_type === 'PARAMEDIC' && mobileRegex.test(lead_resp?.paramedic_details?.contact_number_1)) {
                    to_mobile_number = lead_resp?.paramedic_details?.contact_number_1
                    to_email = lead_resp?.paramedic_details?.email || lead_resp?.email
                }
                // For SCELLCARE flows, the "user name" is the mother's name
                const scellcareName =
                    lead_resp?.mother_name ||
                    core_user_resp?.first_name ||
                    core_user_resp?.email ||
                    core_user_resp?.mobile_number;

                // Common SCELLCARE variables
                variable_details.user_name = variable_details.user_name || scellcareName;
                variable_details.full_name = scellcareName;
                variable_details.client_name = scellcareName || variable_details.client_name;
                variable_details.paramedic_user_name = lead_resp?.paramedic_details?.paramedic_name;
                variable_details.client_unique_id = lead_resp?.client_unique_id;
                variable_details.paramedic_name = lead_resp?.paramedic_details?.paramedic_name;
                variable_details.paramedic_client_name = lead_resp?.mother_name;
                variable_details.paramedic_hospital_name = lead_resp?.paramedic_details?.hospital_name;
                variable_details.category = lead_resp?.payment_package;
                variable_details.package_type = lead_resp?.payment_package;
                variable_details.amount = lead_resp?.package_amount;
                variable_details.package_amount = lead_resp?.package_amount;
                variable_details.requested_amount = lead_resp?.package_amount_requested;
                // let technical_report_link = "report link"
                // variable_details.technical_report_url = technical_report_link
                variable_details.technical_report_url = lead_resp?.technical_report_link;
                variable_details.date = lead_resp?.appointment_date || variable_details?.date;
                variable_details.time = lead_resp?.appointment_time || variable_details?.time;
                variable_details.number = lead_resp?.mobile_number || variable_details?.number;

                // Appointment templates need sales executive details
                if (
                    template_name === "SCHEDULE_APPOINTMENT_CLIENT" ||
                    template_name === "SCHEDULE_APPOINTMENT_SALES_EXECUTIVE"
                ) {
                    const salesExecutiveId = lead_resp?.assigned_sales_executive;
                    if (salesExecutiveId) {
                        const appointmentSalesExecutive: any = await getOne(SalesExecutive, { id: salesExecutiveId });
                        if (appointmentSalesExecutive) {
                            variable_details.sales_person_name =
                                appointmentSalesExecutive?.full_name || variable_details?.sales_person_name;
                            // For sales executive template, USER_NAME should be lead/client name
                            variable_details.user_name = lead_resp?.mother_name || variable_details?.user_name;
                            // Number in template refers to sales executive contact
                            variable_details.sales_executive_number =
                                appointmentSalesExecutive?.primary_phone || variable_details?.number;
                        }
                    }
                }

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
                    to_email = prgegen_resp?.email
                }
                // to_mobile_number = prgegen_resp?.mobile_number

                variable_details.user_name =
                    prgegen_resp.first_name + (prgegen_resp.last_name ? ' ' + prgegen_resp.last_name : '')
                        ? prgegen_resp.first_name + (prgegen_resp.last_name ? ' ' + prgegen_resp.last_name : '')    
                        : prgegen_resp?.email_address !== ''
                            ? prgegen_resp.email_address
                            : prgegen_resp?.mobile_number;


                variable_details.full_name =  
                    prgegen_resp.first_name + (prgegen_resp.last_name ? ' ' + prgegen_resp.last_name : '')
                        ? prgegen_resp.first_name + (prgegen_resp.last_name ? ' ' + prgegen_resp.last_name : '')    
                        : prgegen_resp?.email_address !== ''
                            ? prgegen_resp.email_address
                            : prgegen_resp?.mobile_number;

                variable_details.client_name = prgegen_resp.first_name + (prgegen_resp.last_name ? ' ' + prgegen_resp.last_name : '')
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

        if (transvidhan_id != 0) {
            const filterQuery = {
                id: transvidhan_id
            }
            const tranavidhan_resp: any = await getOne(Transvidan, filterQuery);
            if (tranavidhan_resp) {
                if (notification_user_type === 'TRANSVIDHAN') {
                    to_mobile_number = tranavidhan_resp?.mobile_number
                    to_email = tranavidhan_resp?.email
                }
                variable_details.user_name =
                    tranavidhan_resp.first_name + (tranavidhan_resp.last_name ? ' ' + tranavidhan_resp.last_name : '')
                        ? tranavidhan_resp.first_name + (tranavidhan_resp.last_name ? ' ' + tranavidhan_resp.last_name : '')
                        : tranavidhan_resp?.email !== ''
                            ? tranavidhan_resp.email
                            : tranavidhan_resp.mobile_number;

                variable_details.full_name = tranavidhan_resp.first_name + (tranavidhan_resp.last_name ? ' ' + tranavidhan_resp.last_name : '')
                    ? tranavidhan_resp.first_name + (tranavidhan_resp.last_name ? ' ' + tranavidhan_resp.last_name : '')
                    : tranavidhan_resp?.email !== ''
                        ? tranavidhan_resp.email
                        : tranavidhan_resp.mobile_number;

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

            const setting_type_id = await getLookupCodeId('SERVER_SETTING_TYPE', 'EMAIL')
            const server_query = {
                setting_type_id: setting_type_id,
                status: "ACTIVATED",
                is_active: true
            }
           
            const user_server_settings_details: any = await getOne(UserServerSettings, server_query);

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


                        const emailVars = buildEmailVariablesFromConfig(
                            template_name,
                            variable_details,
                            initialVariableDetails
                        );
                        const finalEmailVars = {
                            ...initialVariableDetails,
                            ...emailVars
                        };

                        await sendEmailUsingMSG91(template_details?.email_template_id, msg91_from_name?.value, msg91_email?.value, msg91_domain?.value, msg91_auth_key?.value, msg91_email_url?.value, to_email, "", finalEmailVars)
                        // await sendEmailUsingMSG91(
                        //     "template_11_02_2026_14_02",
                        //     "transcell",
                        //     from_email,
                        //     domain,
                        //     "476333Asm73qck690b124eP1",
                        //     "https://control.msg91.com/api/v5/email/send",
                        //     "sramitha.yerubandi@adya.ai",
                        //     "",
                        //     finalEmailVars
                        // )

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
 
            console.log("SMS", otp)
            const sms_details = {}

            const setting_type_id = await getLookupCodeId('SERVER_SETTING_TYPE', 'SMS')
            const server_query = {
                setting_type_id: setting_type_id,
                status: "ACTIVATED",
                is_active: true
            }
      
            const user_server_settings_details: any = await getOne(UserServerSettings, server_query);
          
            if (to_mobile_number != "" && to_mobile_number != null && user_server_settings_details) {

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
         
            console.log("EMAIL AND SMS OTP :- ", otp, to_mobile_number)


            let setting_type_id = await getLookupCodeId('SERVER_SETTING_TYPE', 'SMS')
            let server_query = {
                setting_type_id: setting_type_id,
                status: "ACTIVATED",
                is_active: true
            }
      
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

            setting_type_id = await getLookupCodeId('SERVER_SETTING_TYPE', 'EMAIL')
             server_query = {
                setting_type_id: setting_type_id,
                status: "ACTIVATED",
                is_active: true
            }
           
             user_server_settings_details = await getOne(UserServerSettings, server_query);
            console.log("user server settings for email = >", JSON.stringify(to_email))
            // console.log("=====================================0",template_details)
            // to_email = "sramitha.yerubandi@adya.ai"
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


                        const emailVars = buildEmailVariablesFromConfig(
                            template_name,
                            variable_details,
                            initialVariableDetails
                        );
                        const finalEmailVars = {
                            ...initialVariableDetails,
                            ...emailVars
                        };

                        await sendEmailUsingMSG91(template_details?.email_template_id, msg91_from_name?.value, msg91_email?.value, msg91_domain?.value, msg91_auth_key?.value, msg91_email_url?.value, to_email, "", finalEmailVars)
                        // await sendEmailUsingMSG91(
                        //     "template_11_02_2026_14_02",
                        //     "transcell",
                        //     from_email,
                        //     domain,
                        //     "476333Asm73qck690b124eP1",
                        //     "https://control.msg91.com/api/v5/email/send",
                        //     "sramitha.yerubandi@adya.ai",
                        //     "",
                        //     finalEmailVars
                        // )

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
                message: template_details.sms_description,
                subject: template_details.subject,
                user_id: core_user_id,
                lead_id: lead_id,
                pregen_id: pregen_id,
                user_details: core_user_resp,
                user_type: notification_user_type
            }
            if (otp == "") {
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
import { GlobalEnv } from '../../config/env';
import { v4 as uuidv4 } from 'uuid';
import { randomBytes } from 'crypto';
import { Storage } from "@google-cloud/storage";
import ReportService from './reportService';
import { PuppeteerPDFGenerator } from './puppeteer-pdf-generator';
import {
    ScellcareLead,
    User,
    Csv,
    SalesExecutive,
    Hospital,
    Transvidan,
    MesenCollection,
    ProcedureCollection,
    Payout,
    Pregen,
    getOne,
    createDocument,
    ExcelHelper,
    TerritoryManager
} from '@transcell-backend/shared-utils';
const reportService = new ReportService();
const excel4node = require('excel4node');

// import { generateRandomAlphanumeric } from '@transcell-backend/shared-utils';

class FileUploadService {
    private pdfGenerator: PuppeteerPDFGenerator;

    constructor() {
        this.pdfGenerator = new PuppeteerPDFGenerator();
    }

    async file_upload(body: any) {
        try {
            let filetype = body?.filetype
            let module = body?.module
            let base64_data = body?.base64_data
            let extension = body?.extension

            const BUCKET_NAME = `${GlobalEnv.BUCKET_NAME}`
            const BUCKET_ACCESS_URL = `${GlobalEnv.BUCKET_ACCESS_URL}`

            let link = ""


            const uniqueId = uuidv4();

            const storage = new Storage({
                credentials: GlobalEnv?.BUCKET_CREDENTIALS, // replace this with the path to your service account key file
            });
            const bucket = storage.bucket(BUCKET_NAME);
            const file = bucket.file(filetype + "/" + module + "/file-" + uniqueId + extension);

            // Convert base64 data to a buffer
            const buffer = Buffer.from(base64_data, 'base64');

            // Upload the buffer to GCP
            await file.save(buffer);

            link = BUCKET_ACCESS_URL + filetype + "/" + module + "/file-" + uniqueId + extension;
            let resp = {
                "status_code": 200,
                "details": { data: link }
            }
            return resp

        } catch (err) {
            console.error("Service Error ======================", err)
            throw err;
        }
    }

    async generateAndUploadReport(lead_id: string, filetype: string = 'reports', module: string = 'documents') {
        try {
            if (!lead_id) {
                throw new Error('lead_id is required');
            }

            // Fetch lead data
            const lead: any = await getOne(ScellcareLead, { id: lead_id });

            if (!lead || Array.isArray(lead)) {
                throw new Error(`Lead not found with id: ${lead_id}`);
            }

            // Extract lead data
            const leadData = {
                mother_name: (lead as any).mother_name,
                father_name: (lead as any).father_name,
                date_of_delivery: (lead as any).date_of_delivery,
                client_unique_id: (lead as any).client_unique_id,
                delivery_hospital_name: (lead as any).delivery_hospital_name,
                time_of_delivery: (lead as any).time_of_delivery,
                sample_received_date: (lead as any).sample_received_date,
            };

            const reportData = {
                sample_received_date: (lead as any).sample_received_date || '',
                sample_processed_date: (lead as any).sample_processed_date || '',
                technical_processing: (lead as any).technical_processing || {},
                sample_collection: (lead as any).sample_collection || {}
            };

            console.log("reportData", reportData);

            // Generate combined report (all 3 reports in one PDF)
            const combinedReport = await reportService.generateCombinedReport(reportData, leadData);

            // Upload to GCP
            const BUCKET_NAME = `${GlobalEnv.BUCKET_NAME}`;
            const BUCKET_ACCESS_URL = `${GlobalEnv.BUCKET_ACCESS_URL}`;
            const storage = new Storage({
                credentials: GlobalEnv?.BUCKET_CREDENTIALS,
            });
            const bucket = storage.bucket(BUCKET_NAME);

            const clientId = leadData.client_unique_id || 'report';
            const uniqueId = randomBytes(5).toString('hex'); // 10 chars
            const extension = '.pdf';
            const filename = `R_${clientId}_${uniqueId}${extension}`;

            const file = bucket.file(filetype + "/" + module + "/" + filename);
            await file.save(combinedReport);

            const link = BUCKET_ACCESS_URL + filetype + "/" + module + "/" + filename;

            return {
                status_code: 200,
                details: {
                    link: link,
                    filename: filename
                }
            };

        } catch (err) {
            console.error("Report Generation Error ======================", err);
            throw err;
        }
    }

    async generateAndUploadClientAgreement(lead_id: string) {
        try {
            if (!lead_id) {
                throw new Error('lead_id is required');
            }

            // Fetch lead data
            const lead: any = await getOne(ScellcareLead, { id: lead_id });

            if (!lead || Array.isArray(lead)) {
                throw new Error(`Lead not found with id: ${lead_id}`);
            }

            // Check if agreement is fully filled
            const isAgreementComplete = this.isAgreementFullyFilled(lead);
            if (!isAgreementComplete) {
                throw new Error('Client agreement is not fully completed. Please ensure all fields are filled and signed.');
            }

            // Generate PDF from agreement data
            const pdfBuffer = await this.generateClientAgreementPDF(lead);

            // Upload to GCP
            const BUCKET_NAME = `${GlobalEnv.BUCKET_NAME}`;
            const BUCKET_ACCESS_URL = `${GlobalEnv.BUCKET_ACCESS_URL}`;
            const storage = new Storage({
                credentials: GlobalEnv?.BUCKET_CREDENTIALS,
            });
            const bucket = storage.bucket(BUCKET_NAME);

            // Create unique filename based on user and timestamp
            const motherName = (lead.agreement_client_party?.client_full_name || lead.mother_name || 'client').replace(/[^a-zA-Z0-9]/g, '_');
            const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
            const uniqueId = uuidv4();
            const filename = `Client_Agreement_${motherName}_${timestamp}_${uniqueId}.pdf`;

            const file = bucket.file('agreements/scellcare/' + filename);
            await file.save(pdfBuffer);

            const link = BUCKET_ACCESS_URL + 'agreements/scellcare/' + filename;

            // Schedule file for deletion after upload (cleanup after 1 hour)
            // setTimeout(async () => {
            //     try {
            //         await file.delete().catch(err => 
            //             console.log('File already deleted or does not exist:', err.message)
            //         );
            //         console.log(`Cleaned up agreement file: ${filename}`);
            //     } catch (cleanupErr) {
            //         console.error('Error during file cleanup:', cleanupErr);
            //     }
            // }, 60 * 60 * 1000); // 1 hour

            return {
                status_code: 200,
                details: {
                    link: link,
                    filename: filename
                }
            };

        } catch (err) {
            console.error("Client Agreement PDF Generation Error ======================", err);
            throw err;
        }
    }

    isAgreementFullyFilled(lead: any): boolean {
        if (!lead) return false;
        
        // Agreement Date
        if (!lead.agreement_date) return false;
        
        // Client Party Info
        const cp = lead.agreement_client_party || {};
        if (!cp.client_title || !cp.client_full_name || !cp.relation_title || !cp.relation_name || !cp.residence || !cp.city || !cp.state) return false;
        
        // Mother Info
        const m = lead.agreement_mother_details || {};
        if (!m.client_name || !m.surname || !m.expected_delivery_date || !m.occupation || !m.cell_phone_1 || !m.email_1 || !m.scheduled_cesarean || !m.multiple_births || !m.permanent_address) return false;
        
        // Father Info
        const f = lead.agreement_father_details || {};
        if (!f.first_name || !f.surname || !f.occupation || !f.cell_phone || !f.email_1) return false;
        
        // Delivery Info
        const d = lead.agreement_delivery_details || {};
        if (!d.hospital_name || !d.hospital_location || !d.contact_no) return false;
        
        // Health Questionnaire - check required fields
        const h = lead.agreement_health_questionnaire || {};
        const healthRequired = [
            'feeling_healthy_today','complications_this_pregnancy','complications_other_pregnancy','prior_health_issues','maternal_medications','donor_conception','previous_cord_blood_attempt','received_growth_hormones','aware_of_cord_stem_cell','blood_disorder','seizures','malaria_rabies','blood_donor_refused','infections_or_surgery','hepatitis_jaundice','hla_typed','hiv_test','aids_complications'
        ];
        for (const key of healthRequired) { 
            if (!h[key]) return false; 
        }
        
        // Signatures
        const s = lead.agreement_signatures || {};
        if (!s.mother_name || !s.mother_signature || !s.mother_signature_date || !s.father_name || !s.father_signature || !s.father_signature_date) return false;
        
        return true;
    }

    async generateClientAgreementPDF(lead: any): Promise<Buffer> {
        try {
            return await this.pdfGenerator.generateClientAgreementPDF(lead);
        } catch (err) {
            console.error('Error generating PDF:', err);
            throw new Error('Failed to generate PDF');
        }
    }

    async generateProductAccountabilityRecordPDF(case_id: string): Promise<Buffer> {
        try {
            const trimmed = String(case_id).trim();
            const isNumeric = /^[0-9]+$/.test(trimmed);

            const query = isNumeric ? { id: Number(trimmed) } : { _id: trimmed };
            const record: any = await getOne(Transvidan, query);

            if (!record || Array.isArray(record)) {
                throw new Error(`Transvidan case not found with id: ${case_id}`);
            }

            return await this.pdfGenerator.generateProductAccountabilityRecordPDF(record);
        } catch (err) {
            console.error('Product Accountability Record PDF Generation Error:', err);
            throw err;
        }
    }

    async generateAndUploadProductAccountabilityRecord(case_id: string) {
        try {
            if (!case_id) {
                throw new Error('case_id is required');
            }

            const pdfBuffer = await this.generateProductAccountabilityRecordPDF(case_id);

            const BUCKET_NAME = `${GlobalEnv.BUCKET_NAME}`;
            const BUCKET_ACCESS_URL = `${GlobalEnv.BUCKET_ACCESS_URL}`;
            const storage = new Storage({
                credentials: GlobalEnv?.BUCKET_CREDENTIALS,
            });
            const bucket = storage.bucket(BUCKET_NAME);

            const uniqueId = uuidv4();
            const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
            const filename = `Product_Accountability_Record_${case_id}_${timestamp}_${uniqueId}.pdf`;

            const file = bucket.file(`reports/transvidan/${filename}`);
            await file.save(pdfBuffer);

            const link = `${BUCKET_ACCESS_URL}reports/transvidan/${filename}`;

            return {
                status_code: 200,
                details: {
                    link,
                    filename
                }
            };
        } catch (err) {
            console.error('Product Accountability Record Upload Error ======================', err);
            throw err;
        }
    }

    async generateCD34AccountabilityRecordPDF(case_id: string): Promise<Buffer> {
        try {
            const trimmed = String(case_id).trim();
            const isNumeric = /^[0-9]+$/.test(trimmed);

            const query = isNumeric ? { id: Number(trimmed) } : { _id: trimmed };
            const record: any = await getOne(ProcedureCollection, query);

            if (!record || Array.isArray(record)) {
                throw new Error(`Procedure case not found with id: ${case_id}`);
            }

            return await this.pdfGenerator.generateCD34AccountabilityRecordPDF(record);
        } catch (err) {
            console.error('CD34 Accountability Record PDF Generation Error:', err);
            throw err;
        }
    }

    async generateAndUploadCD34AccountabilityRecord(case_id: string) {
        try {
            if (!case_id) {
                throw new Error('case_id is required');
            }

            const pdfBuffer = await this.generateCD34AccountabilityRecordPDF(case_id);

            const BUCKET_NAME = `${GlobalEnv.BUCKET_NAME}`;
            const BUCKET_ACCESS_URL = `${GlobalEnv.BUCKET_ACCESS_URL}`;
            const storage = new Storage({
                credentials: GlobalEnv?.BUCKET_CREDENTIALS,
            });
            const bucket = storage.bucket(BUCKET_NAME);

            const uniqueId = uuidv4();
            const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
            const filename = `CD34_Accountability_Record_${case_id}_${timestamp}_${uniqueId}.pdf`;

            const file = bucket.file(`reports/procedure/${filename}`);
            await file.save(pdfBuffer);

            const link = `${BUCKET_ACCESS_URL}reports/procedure/${filename}`;

            return {
                status_code: 200,
                details: {
                    link,
                    filename
                }
            };
        } catch (err) {
            console.error('CD34 Accountability Record Upload Error ======================', err);
            throw err;
        }
    }

    async generateTCRAccountabilityRecordPDF(case_id: string): Promise<Buffer> {
        try {
            const trimmed = String(case_id).trim();
            const isNumeric = /^[0-9]+$/.test(trimmed);

            const query = isNumeric ? { id: Number(trimmed) } : { _id: trimmed };
            const record: any = await getOne(ProcedureCollection, query);

            if (!record || Array.isArray(record)) {
                throw new Error(`Procedure case not found with id: ${case_id}`);
            }

            return await this.pdfGenerator.generateTCRAccountabilityRecordPDF(record);
        } catch (err) {
            console.error('TCR Accountability Record PDF Generation Error:', err);
            throw err;
        }
    }

    async generateAndUploadTCRAccountabilityRecord(case_id: string) {
        try {
            if (!case_id) {
                throw new Error('case_id is required');
            }

            const pdfBuffer = await this.generateTCRAccountabilityRecordPDF(case_id);

            const BUCKET_NAME = `${GlobalEnv.BUCKET_NAME}`;
            const BUCKET_ACCESS_URL = `${GlobalEnv.BUCKET_ACCESS_URL}`;
            const storage = new Storage({
                credentials: GlobalEnv?.BUCKET_CREDENTIALS,
            });
            const bucket = storage.bucket(BUCKET_NAME);

            const uniqueId = uuidv4();
            const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
            const filename = `TCR_Accountability_Record_${case_id}_${timestamp}_${uniqueId}.pdf`;

            const file = bucket.file(`reports/procedure/${filename}`);
            await file.save(pdfBuffer);

            const link = `${BUCKET_ACCESS_URL}reports/procedure/${filename}`;

            return {
                status_code: 200,
                details: {
                    link,
                    filename
                }
            };
        } catch (err) {
            console.error('TCR Accountability Record Upload Error ======================', err);
            throw err;
        }
    }

    
    colName(n: number): string {
        let ordA = 'A'.charCodeAt(0);
        let ordZ = 'Z'.charCodeAt(0);
        let len = ordZ - ordA + 1;

        let s = "";
        while (n >= 0) {
            s = String.fromCharCode(n % len + ordA) + s;
            n = Math.floor(n / len) - 1;
        }
        return s;
    }

    downloadScellcareLeadExcel = async (query: any, body: any, error_data: any, create_error_json: any) => {
        try {
            var wb = new excel4node.Workbook();

            var styleHeading = wb.createStyle({
                alignment: {
                    horizontal: 'center'
                },
                font: {
                    size: 14,
                    bold: true
                },
                border: {
                    left: {
                        style: 'thin',
                        color: 'black',
                    },
                    right: {
                        style: 'thin',
                        color: 'black',
                    },
                    top: {
                        style: 'thin',
                        color: 'black',
                    },
                    bottom: {
                        style: 'thin',
                        color: 'black',
                    },
                    outline: false,
                },
                fill: {
                    type: "pattern",
                    patternType: 'solid',
                    fgColor: '#99ff99'
                }
            });
            var styleSubHeading = wb.createStyle({
                alignment: {
                    horizontal: 'center'
                },
                font: {
                    size: 14,
                    bold: true
                },
                border: {
                    left: {
                        style: 'thin',
                        color: 'black',
                    },
                    right: {
                        style: 'thin',
                        color: 'black',
                    },
                    top: {
                        style: 'thin',
                        color: 'black',
                    },
                    bottom: {
                        style: 'thin',
                        color: 'black',
                    },
                    outline: false,
                },
                fill: {
                    type: "pattern",
                    patternType: 'solid',
                    fgColor: '#ffff66'
                }
            });

            var csvScema: any = await this.scellcareLeadSchemaForCSV();

            await Promise.all([
                this.scellcareLeadTemplateSheet(wb, styleHeading, styleSubHeading, csvScema?.scellcare_lead_schema, error_data),
                this.scellcareLeadErrorSheet(wb, styleHeading, create_error_json),
            ]);

            const wb_buffer = await wb.writeToBuffer();
            const wb_buffer_base64 = wb_buffer.toString('base64');

            let fileupload_data = {
                filetype: "excel",
                module: "LEAD",
                base64_data: wb_buffer_base64,
                extension: ".xlsx"
            }

            var uploadFileResp = await this.file_upload(fileupload_data);
            let response = { url: uploadFileResp?.details?.data }
            return response
        } catch (err) {
            console.error("Service Error ======================", err)
            throw err;
        }
    }


    async scellcareLeadTemplateSheet(wb: any, styleHeading: any, styleSubHeading: any, csvScema: any, error_data: any) {
        var ws = wb.addWorksheet('Scellcare Lead');

        var totalColumns = csvScema.map((o: any) => o.section_fields.length).reduce((sum: any, item: any) => sum + item);

        console.log("----total columns---", totalColumns)


        ws.cell(1, 1, 1, 1, true, true)
            .string(`Disclaimer:Please do not edit the headers i.e, from rows 1 to 3`)
            .style(styleHeading);
        ws.cell(1, 2, 1, totalColumns, true)
            .string(`Scellcare Leads`)
            .style(styleHeading);


        let et = 0;
        for (var i = 0; i < csvScema.length; i++) {
            let item = csvScema[i];
            let st = et + 1;
            if (item.section_fields.length > 0) {
                et += item.section_fields.length;
                ws.cell(2, st, 2, et, true).string(item.section_name)
                    .style(styleSubHeading);

                for (var j = 0; j < item.section_fields.length; j++) {
                    let sitem = item.section_fields[j];
                    let popup = Array.isArray(sitem?.comments) ? sitem?.comments[0] : sitem?.comments
                    let string_val = sitem.field_name
                    if (sitem?.mandatory) {
                        string_val = "*" + string_val
                    }
                    ws.cell(3, (st + j), 3, (st + j), true)
                        .string(string_val)
                        .style(styleSubHeading).comment(popup?.heading + "\n" + popup?.comment_text + "\n" + JSON.stringify(popup?.key_details));
                    // console.log("${this.colName((st+j)-1)}4",this.colName((st+j)-1));

                    switch (sitem.type) {
                        case "text": {
                            ws.addDataValidation({
                                type: 'textLength',
                                allowBlank: true,
                                prompt: sitem.input_info,
                                errorTitle: 'Invalid Option',
                                operator: 'greaterThanOrEqual',
                                formulas: [sitem?.min, sitem?.max],
                                error: sitem.error_info,
                                sqref: `${this.colName((st + j) - 1)}4:${this.colName((st + j) - 1)}100`
                            });
                            break;
                        }
                        case "dropdown": {
                            // console.log("-----------",st,sitem.type)
                            ws.addDataValidation({
                                type: 'list',
                                allowBlank: true,
                                prompt: sitem.input_info,
                                errorTitle: 'Invalid Option',
                                error: sitem.error_info,
                                showDropDown: true,
                                sqref: `${this.colName((st + j) - 1)}4:${this.colName((st + j) - 1)}100`,
                                formulas: [sitem.dropdown.slice(0, 40).toString()],
                            });
                            break;

                        }
                        case "decimal": {
                            // console.log("-----------",st,sitem.type)
                            ws.addDataValidation({
                                type: 'decimal',
                                allowBlank: true,
                                prompt: sitem.input_info,
                                errorTitle: 'Invalid Option',
                                error: sitem.error_info,
                                showDropDown: true,
                                sqref: `${this.colName((st + j) - 1)}4:${this.colName((st + j) - 1)}100`,
                                formulas: [sitem?.min, 999999],
                                // formulas: [sitem.dropdown.slice(0, 15).toString()],
                            });
                            break;
                        }
                        case "phone": {
                            ws.addDataValidation({
                                type: 'textLength',
                                allowBlank: true,
                                prompt: sitem.input_info,
                                errorTitle: 'Invalid Option',
                                operator: 'equal',
                                formulas: [10],
                                // formulas:[`AND(ISNUMBER(VALUE(${this.colName((st+j)-1)}4:${this.colName((st+j)-1)}100)))`],
                                error: sitem.error_info,
                                sqref: `${this.colName((st + j) - 1)}4:${this.colName((st + j) - 1)}100`
                            });
                            break;
                        }
                        case "date": {
                            ws.addDataValidation({
                                type: 'date',
                                allowBlank: false, // Allow empty cells
                                prompt: sitem.input_info, // Prompt message for the input
                                errorTitle: 'Invalid Date',
                                error: sitem.error_info, // Error message for invalid dates
                                formula1: 'AND(ISDATE(' + this.colName((st + j) - 1) + '4:' + this.colName((st + j) - 1) + '100), ' +
                                    'ISNUMBER(VALUE(MID(' + this.colName((st + j) - 1) + '4:' + this.colName((st + j) - 1) + '100, 1, 4))), ' +
                                    'MID(' + this.colName((st + j) - 1) + '4:' + this.colName((st + j) - 1) + '100, 5, 1) = "-", ' +
                                    'ISNUMBER(VALUE(MID(' + this.colName((st + j) - 1) + '4:' + this.colName((st + j) - 1) + '100, 6, 2))), ' +
                                    'MID(' + this.colName((st + j) - 1) + '4:' + this.colName((st + j) - 1) + '100, 8, 1) = "-", ' +
                                    'ISNUMBER(VALUE(MID(' + this.colName((st + j) - 1) + '4:' + this.colName((st + j) - 1) + '100, 9, 2)))',
                                sqref: `${this.colName((st + j) - 1)}4:${this.colName((st + j) - 1)}100` // Range of cells to apply validation
                            });
                            break;
                        }
                    }
                }
            }
        }


        for (var i = 1; i <= totalColumns; i++) {
            ws.column(i).setWidth(50);
        }

        const redColor = '#FF0000';
        if (error_data && error_data.length > 0) {
            // console.log("error_data==================>", error_data.length)
            // console.log("error_data==================>", JSON.stringify(error_data))
            // Iterate over each record in error_data and write it to the worksheet
            for (let i = 0; i < error_data.length; i++) {
                let rowData = error_data[i]; // Get the current record from error_data
                // Write rowData to the worksheet starting from row number 5
                console.log("rowData==================>", JSON.stringify(rowData))
                for (let col = 1; col <= rowData.length; col++) {
                    // console.log(5 + i, col, rowData[col - 1])
                    let value = rowData[col - 1];
                    let cell = ws.cell(4 + i, col);
                    if (value === null) {
                        cell.style({
                            fill: {
                                type: 'pattern',
                                patternType: 'solid',
                                fgColor: redColor
                            }
                        });
                    } else if (typeof value === 'string') {
                        cell.string(value); // Write string value to the cell
                    } else if (typeof value === 'number') {
                        cell.number(value); // Write number value to the cell
                    } else if (typeof value === 'boolean') {
                        cell.bool(value);
                    } else if (value?.hyperlink) {
                        cell.string(value?.hyperlink); // Write string value to the cell
                    } else if (typeof value === 'object') {
                        // console.log("ddddddddddddd",JSON.stringify(value))
                        // cell.string(JSON.stringify(value)); 
                        if (value instanceof Date) {
                            cell.date(value); // Write date object directly to the cell
                        }
                    } else {
                        // Handle other data types here, or simply leave the cell empty
                        cell.string(''); // Empty string for unsupported types
                    }

                }
            }
        }

        ws.column(4).freeze(4);


    }

    async scellcareLeadErrorSheet(wb: any, styleHeading: any, create_error_json: any) {
        // console.log("create_error_json ==> ", JSON.stringify(create_error_json))
        if (create_error_json?.length > 0) {
            var create_errors = wb.addWorksheet('errors');
            create_errors.cell(1, 1).string('S.no').style(styleHeading);
            create_errors.cell(1, 2).string('Mother Name').style(styleHeading);
            create_errors.cell(1, 3).string('Error').style(styleHeading);
            create_errors.cell(1, 4).string('Path').style(styleHeading);
            for (let i = 0; i < create_error_json.length; i++) {
                let ErrorObj = create_error_json[i];
                // console.log("cccccccccccccccccccccccccc", ErrorObj);
                create_errors.cell(i + 2, 1).number(i + 1);
                create_errors.cell(i + 2, 2).string(ErrorObj?.mother_name || '');
                create_errors.cell(i + 2, 3).string(ErrorObj.error);
                create_errors.cell(i + 2, 4).string(ErrorObj?.path || '');
            }
        }
    }

    async scellcareLeadSchemaForCSV() {

        let ScellcareLeadCsvSchema = [
            {
                section_name: 'Mother Information',
                section_fields: [
                    {
                        field_name: 'Mother Name',
                        type: 'text',
                        min: 2,
                        max: 100,
                        mandatory: true,
                        input_info: 'Please enter the Mother Name',
                        error_info: 'Mother Name should contain atleast 2 characters',
                        comments: {
                            heading: 'Rules',
                            comment_text: 'Mother Name should contain atleast 2 characters',
                            key_details: { model: 'scellcare_lead', field_key: 'mother_name' },
                        },
                        prompt: 'enter the mother name',
                        dropdown: [],
                    },
                    {
                        field_name: 'Mother Date of Birth',
                        type: 'date',
                        min: 0,
                        max: 0,
                        mandatory: false,
                        input_info: 'Please enter the Mother Date of Birth (YYYY-MM-DD)',
                        error_info: 'Please enter a valid date in YYYY-MM-DD format',
                        comments: {
                            heading: 'Rules',
                            comment_text: 'Date format should be YYYY-MM-DD',
                            key_details: { model: 'scellcare_lead', field_key: 'mother_dob' },
                        },
                        prompt: 'enter the date of birth',
                        dropdown: [],
                    }
                ]
            },
            {
                section_name: 'Father Information',
                section_fields: [
                    {
                        field_name: 'Father Name',
                        type: 'text',
                        min: 2,
                        max: 100,
                        mandatory: true,
                        input_info: 'Please enter the Father Name',
                        error_info: 'Father Name should contain atleast 2 characters',
                        comments: {
                            heading: 'Rules',
                            comment_text: 'Father Name should contain atleast 2 characters',
                            key_details: { model: 'scellcare_lead', field_key: 'father_name' },
                        },
                        prompt: 'enter the father name',
                        dropdown: [],
                    },
                    {
                        field_name: 'Father Date of Birth',
                        type: 'date',
                        min: 0,
                        max: 0,
                        mandatory: false,
                        input_info: 'Please enter the Father Date of Birth (YYYY-MM-DD)',
                        error_info: 'Please enter a valid date in YYYY-MM-DD format',
                        comments: {
                            heading: 'Rules',
                            comment_text: 'Date format should be YYYY-MM-DD',
                            key_details: { model: 'scellcare_lead', field_key: 'father_dob' },
                        },
                        prompt: 'enter the date of birth',
                        dropdown: [],
                    }
                ]
            },
            {
                section_name: 'Contact Information',
                section_fields: [
                    {
                        field_name: 'Mobile Number',
                        type: 'phone',
                        min: 10,
                        max: 10,
                        mandatory: true,
                        input_info: 'Please enter the Mobile Number',
                        error_info: 'Mobile Number should be 10 digits',
                        comments: {
                            heading: 'Rules',
                            comment_text: 'Mobile Number should be 10 digits',
                            key_details: { model: 'scellcare_lead', field_key: 'mobile_number' },
                        },
                        prompt: 'enter the mobile number',
                        dropdown: [],
                    },
                    {
                        field_name: 'Alternate Number',
                        type: 'phone',
                        min: 10,
                        max: 10,
                        mandatory: false,
                        input_info: 'Please enter the Alternate Number',
                        error_info: 'Alternate Number should be 10 digits',
                        comments: {
                            heading: 'Rules',
                            comment_text: 'Alternate Number should be 10 digits',
                            key_details: { model: 'scellcare_lead', field_key: 'alternate_number' },
                        },
                        prompt: 'enter the alternate number',
                        dropdown: [],
                    },
                    {
                        field_name: 'Email',
                        type: 'text',
                        min: 5,
                        max: 100,
                        mandatory: false,
                        input_info: 'Please enter the Email',
                        error_info: 'Email should be a valid email address',
                        comments: {
                            heading: 'Rules',
                            comment_text: 'Email should be a valid email address',
                            key_details: { model: 'scellcare_lead', field_key: 'email' },
                        },
                        prompt: 'enter the email',
                        dropdown: [],
                    },
                    {
                        field_name: 'Address',
                        type: 'text',
                        min: 5,
                        max: 500,
                        mandatory: false,
                        input_info: 'Please enter the Address',
                        error_info: 'Address should not exceed 500 characters',
                        comments: {
                            heading: 'Rules',
                            comment_text: 'Address should not exceed 500 characters',
                            key_details: { model: 'scellcare_lead', field_key: 'address' },
                        },
                        prompt: 'enter the address',
                        dropdown: [],
                    },
                    {
                        field_name: 'Delivery due date',
                        type: 'date',
                        min: 0,
                        max: 0,
                        mandatory: true,
                        input_info: 'Please enter the Delivery due date (YYYY-MM-DD)',
                        error_info: 'Please enter a valid date in YYYY-MM-DD format',
                        comments: {
                            heading: 'Rules',
                            comment_text: 'Date format should be YYYY-MM-DD',
                            key_details: { model: 'scellcare_lead', field_key: 'delivery_due_date' },
                        },
                        prompt: 'enter the delivery due date',
                        dropdown: [],
                    },
                ]
            },
            {
                section_name: 'Hospital Information',
                section_fields: [
                    {
                        field_name: 'Hospital Name',
                        type: 'text',
                        min: 2,
                        max: 150,
                        mandatory: false,
                        input_info: 'Please enter the Hospital Name',
                        error_info: 'Hospital Name should contain atleast 2 characters',
                        comments: {
                            heading: 'Rules',
                            comment_text: 'Hospital Name should contain atleast 2 characters',
                            key_details: { model: 'scellcare_lead', field_key: 'hospital_name' },
                        },
                        prompt: 'enter the hospital name',
                        dropdown: [],
                    },
                    {
                        field_name: 'Phone Number of Hospital',
                        type: 'phone',
                        min: 10,
                        max: 10,
                        mandatory: false,
                        input_info: 'Please enter the Hospital Phone Number',
                        error_info: 'Hospital Phone Number should be 10 digits',
                        comments: {
                            heading: 'Rules',
                            comment_text: 'Hospital Phone Number should be 10 digits',
                            key_details: { model: 'scellcare_lead', field_key: 'hospital_phone' },
                        },
                        prompt: 'enter the hospital phone number',
                        dropdown: [],
                    },
                    {
                        field_name: 'Hospital Email Id',
                        type: 'text',
                        min: 5,
                        max: 120,
                        mandatory: false,
                        input_info: 'Please enter the Hospital Email Id',
                        error_info: 'Hospital Email should be a valid email address',
                        comments: {
                            heading: 'Rules',
                            comment_text: 'Hospital Email should be a valid email address',
                            key_details: { model: 'scellcare_lead', field_key: 'hospital_email' },
                        },
                        prompt: 'enter the hospital email id',
                        dropdown: [],
                    },
                    {
                        field_name: 'Hospital Address',
                        type: 'text',
                        min: 5,
                        max: 500,
                        mandatory: false,
                        input_info: 'Please enter the Hospital Address',
                        error_info: 'Hospital Address should not exceed 500 characters',
                        comments: {
                            heading: 'Rules',
                            comment_text: 'Hospital Address should not exceed 500 characters',
                            key_details: { model: 'scellcare_lead', field_key: 'hospital_address' },
                        },
                        prompt: 'enter the hospital address',
                        dropdown: [],
                    },
                    {
                        field_name: 'Hospital City',
                        type: 'text',
                        min: 2,
                        max: 100,
                        mandatory: false,
                        input_info: 'Please enter the Hospital City',
                        error_info: 'Hospital City should contain atleast 2 characters',
                        comments: {
                            heading: 'Rules',
                            comment_text: 'Hospital City should contain atleast 2 characters',
                            key_details: { model: 'scellcare_lead', field_key: 'hospital_city' },
                        },
                        prompt: 'enter the hospital city',
                        dropdown: [],
                    },
                    {
                        field_name: 'Hospital State',
                        type: 'text',
                        min: 2,
                        max: 100,
                        mandatory: false,
                        input_info: 'Please enter the Hospital State',
                        error_info: 'Hospital State should contain atleast 2 characters',
                        comments: {
                            heading: 'Rules',
                            comment_text: 'Hospital State should contain atleast 2 characters',
                            key_details: { model: 'scellcare_lead', field_key: 'hospital_state' },
                        },
                        prompt: 'enter the hospital state',
                        dropdown: [],
                    },
                    {
                        field_name: 'Hospital Pincode',
                        type: 'text',
                        min: 5,
                        max: 10,
                        mandatory: false,
                        input_info: 'Please enter the Hospital Pincode',
                        error_info: 'Hospital Pincode should be between 5 and 10 characters',
                        comments: {
                            heading: 'Rules',
                            comment_text: 'Hospital Pincode should be between 5 and 10 characters',
                            key_details: { model: 'scellcare_lead', field_key: 'hospital_pincode' },
                        },
                        prompt: 'enter the hospital pincode',
                        dropdown: [],
                    }
                ]
            },
            {
                section_name: 'Lead Information',
                section_fields: [
                    
                    {
                        field_name: 'Lead Type',
                        type: 'dropdown',
                        min: 0,
                        max: 0,
                        mandatory: true,
                        input_info: 'Please select the Lead Type',
                        error_info: 'Please select a valid Lead Type',
                        comments: {
                            heading: 'Rules',
                            comment_text: 'Select from available options',
                            key_details: { model: 'scellcare_lead', field_key: 'lead_type' },
                        },
                        prompt: 'select the lead type',
                        dropdown: ['in-person', 'social-media', 'referral', 'other'],
                    },
                    {
                        field_name: 'Tele Calling Required',
                        type: 'dropdown',
                        min: 0,
                        max: 0,
                        mandatory: true,
                        input_info: 'Please select if Tele Calling is Required',
                        error_info: 'Please select yes or no',
                        comments: {
                            heading: 'Rules',
                            comment_text: 'Select yes or no',
                            key_details: { model: 'scellcare_lead', field_key: 'tele_calling_required' },
                        },
                        prompt: 'select yes or no',
                        dropdown: ['yes', 'no'],
                    },
                    {
                        field_name: 'Direct Enrollment',
                        type: 'dropdown',
                        min: 0,
                        max: 0,
                        mandatory: true,
                        input_info: 'Please select if Direct Enrollment is required',
                        error_info: 'Please select true or false',
                        comments: {
                            heading: 'Rules',
                            comment_text: 'Select true or false',
                            key_details: { model: 'scellcare_lead', field_key: 'is_direct_enrollment' },
                        },
                        prompt: 'select true or false',
                        dropdown: ['true', 'false'],
                    },
                    {
                        field_name: 'Remarks',
                        type: 'text',
                        min: 0,
                        max: 500,
                        mandatory: false,
                        input_info: 'Please enter any Remarks',
                        error_info: 'Remarks should not exceed 500 characters',
                        comments: {
                            heading: 'Rules',
                            comment_text: 'Remarks should not exceed 500 characters',
                            key_details: { model: 'scellcare_lead', field_key: 'remarks' },
                        },
                        prompt: 'enter the remarks',
                        dropdown: [],
                    }
                ]
            }
        ];

        let response = {
            scellcare_lead_schema: ScellcareLeadCsvSchema
        }

        return response;

    }

    async uploadScellcareLeadExcel(query: any, uploaded_link_url: any) {
        try {
            // const { body, params, headers } = req;
            // let decoded = await jwtInstance.verify(headers.authorization.split(" ")[1]);
            // console.log("qqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq", query);

            let uploaded_link = uploaded_link_url
            // console.log("uploaded_link", uploaded_link);
            const excelHelper = new ExcelHelper();
            var excel_to_json: any = await excelHelper.readExcelFile(uploaded_link);

            var csvScema: any = await this.scellcareLeadSchemaForCSV();
            // console.log("ssssssssssssss", csvScema);

            var allScellcareLeadColumnsFromcsvSchema: any[] = [];

            // Iterate over course_schema
            for (var a = 0; a < csvScema?.scellcare_lead_schema.length; a++) {
                for (var j = 0; j < csvScema?.scellcare_lead_schema[a].section_fields.length; j++) {

                    allScellcareLeadColumnsFromcsvSchema.push(
                        csvScema?.scellcare_lead_schema[a].section_fields[j]
                    );
                }
            }



            // console.log("allScellcareLeadColumnsFromcsvSchema",allScellcareLeadColumnsFromcsvSchema);
            var scellcareLeadModels = [];
            var errors = [];
            var success = [];
            let error_json_data = []
            let create_error_json_data = []

            let success_records = []

            console.log("excel_to_json length--------", excel_to_json.length);

            const isCellEmpty = (v: any) =>
                v === undefined ||
                v === null ||
                v === '' ||
                (typeof v === 'string' && v.trim() === '');

            // console.log("excel_to_json ----------", JSON.stringify(excel_to_json))
            for (var i = 3; i < excel_to_json.length; i++) {
                //   console.log("111111111111111111111111111111111111111111",i);
                // console.log("excel_to_json[i]", excel_to_json[i]);

                let mandatory_flag = false
                var lead_row: any = {}
                // Iterate through all expected columns from schema, not just the Excel row length
                for (var j = 0; j < allScellcareLeadColumnsFromcsvSchema.length; j++) {
                    // Get the cell value, defaulting to null/undefined if the Excel row is shorter
                    var cellValue = j < excel_to_json[i].length ? excel_to_json[i][j] : null;
                    // console.log("excel_to_json[i][j]", cellValue);
                    var keyInfo = allScellcareLeadColumnsFromcsvSchema[j]?.comments?.key_details || allScellcareLeadColumnsFromcsvSchema[j]?.comments[0]?.key_details;
                    // console.log("---------2",allScellcareLeadColumnsFromcsvSchema[j]?.field_name,allScellcareLeadColumnsFromcsvSchema[j]?.mandatory)
                    // Use strict empty checks: loose `false == ""` is true in JS, so Excel boolean FALSE was wrongly treated as empty.
                    if (allScellcareLeadColumnsFromcsvSchema[j]?.mandatory == true && isCellEmpty(cellValue)) {
                        // console.log("errrrrrrrrrrrr", allScellcareLeadColumnsFromcsvSchema[j]?.field_name, cellValue);
                        mandatory_flag = true
                        // Mark this specific cell as null in the row so template can highlight it in red
                        excel_to_json[i][j] = null;
                        errors.push({ Row: i - 3, error: `${allScellcareLeadColumnsFromcsvSchema[j]?.field_name} cannot be null` })
                        create_error_json_data.push({
                            Row: i - 3,
                            mother_name: excel_to_json[i][0] || '',
                            error: `${allScellcareLeadColumnsFromcsvSchema[j]?.field_name} cannot be null`,
                            path: `${this.colName(j)}${i + 1}`
                        })

                    } else {
                        if (isCellEmpty(cellValue)) {
                            cellValue = ""
                        }
                        // Update the Excel row array if needed for consistency
                        if (j < excel_to_json[i].length) {
                            excel_to_json[i][j] = cellValue;
                        }
                    }
                    switch (keyInfo?.model) {
                        case "scellcare_lead": {
                            if (
                                keyInfo?.field_key &&
                                cellValue !== undefined &&
                                cellValue !== null &&
                                cellValue !== '' &&
                                !(typeof cellValue === 'string' && cellValue.trim() === '')
                            ) {
                                lead_row[keyInfo?.field_key] = cellValue;
                            }
                            break;
                        }
                    }
                }
                // console.log("lead_row", lead_row, mandatory_flag);

                if (mandatory_flag == false) {
                    scellcareLeadModels.push(lead_row);
                }

                if (mandatory_flag) {
                    error_json_data.push(excel_to_json[i])
                    console.log("skipped that record...")
                    continue
                } else {
                    success_records.push(excel_to_json[i])
                }

            }
            let error_count = error_json_data.length;
            console.log("scellcareLeadModels", scellcareLeadModels);

            // Helper function to format date to YYYY-MM-DD string
            const formatDate = (date: any): string => {
                if (!date) return '';
                if (date instanceof Date) {
                    const year = date.getFullYear();
                    const month = String(date.getMonth() + 1).padStart(2, '0');
                    const day = String(date.getDate()).padStart(2, '0');
                    return `${year}-${month}-${day}`;
                }
                return String(date);
            };

            // Helper function to calculate age from date of birth
            const calculateAge = (date: any): string => {
                if (!date) return '';
                const birthDate = date instanceof Date ? date : new Date(date);
                if (isNaN(birthDate.getTime())) return '';

                const today = new Date();
                let age = today.getFullYear() - birthDate.getFullYear();
                const monthDiff = today.getMonth() - birthDate.getMonth();
                if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
                    age--;
                }
                return age.toString();
            };

            // Helper function to extract email from object or string
            const extractEmail = (email: any): string => {
                if (!email) return '';
                if (typeof email === 'object' && email.text) {
                    return email.text;
                }
                return String(email);
            };

            for (var i = 0; i < scellcareLeadModels.length; i++) {
                try {
                    var leadData = scellcareLeadModels[i];

                    // First, check if lead already exists (similar to handler logic)
                    const emailForCheck = extractEmail(leadData.email).trim();
                    const mobileForCheck = String(leadData.mobile_number || '').trim();
                    console.log("emailForCheck", emailForCheck);
                    console.log("mobileForCheck", mobileForCheck);

                    const duplicateConditions: any[] = [];
                    if (emailForCheck) {
                        duplicateConditions.push({ email: emailForCheck });
                    }
                    if (mobileForCheck) {
                        duplicateConditions.push({ mobile_number: mobileForCheck });
                    }

                    const existingLead =
                        duplicateConditions.length > 0
                            ? await getOne(ScellcareLead, { $or: duplicateConditions })
                            : null;
                    if (existingLead) {
                        errors.push({ Row: i, error: 'Lead Already Exists' });
                        create_error_json_data.push({
                            Row: i,
                            mother_name: leadData.mother_name || '',
                            error: 'Lead Already Exists'
                        });
                        error_count += 1
                        continue;
                    }

                    // Transform flat structure to nested structure
                    var transformedData: any = {
                        mother_name: leadData.mother_name || '',
                        mother_dob: formatDate(leadData.mother_dob),
                        mother_age: calculateAge(leadData.mother_dob),
                        father_name: leadData.father_name || '',
                        father_dob: formatDate(leadData.father_dob),
                        father_age: calculateAge(leadData.father_dob),
                        mobile_number: mobileForCheck,
                        email: emailForCheck,
                        delivery_due_date: formatDate(leadData.delivery_due_date),
                        lead_type: leadData.lead_type || '',
                        tele_calling_required: leadData.tele_calling_required || '',
                        is_direct_enrollment: (() => {
                            const v = leadData.is_direct_enrollment;
                            if (v === true || v === 1) return true;
                            if (v === false || v === 0) return false;
                            if (typeof v === 'string') {
                                const s = v.trim().toLowerCase();
                                if (s === 'true' || s === 'yes' || s === '1') return true;
                                if (s === 'false' || s === 'no' || s === '0') return false;
                            }
                            return false;
                        })(),
                        remarks: leadData.remarks || '',
                        amount_approval_status: '',
                        payment_status: 'NOT-PAID',
                        status: 'new',
                        created_by_id: query?.created_by_id || 1,
                        is_active: true,
                        role: 'SCELLCARE_LEAD',
                        is_bulk_uploaded:true
                    };

                    // Build address object
                    // Note: Currently Excel only has one address field, so we put it in full_address
                    // If separate address fields are added to schema later, they can be mapped here
                    if (leadData.address) {
                        transformedData.address = {
                            full_address: String(leadData.address || ''),
                            city: '',
                            state: '',
                            postal_code: ''
                        };
                    }

                    // Build hospital_info object
                    transformedData.hospital_info = {
                        name: leadData.hospital_name || '',
                        address: leadData.hospital_address || '',
                        city: leadData.hospital_city || '',
                        state: leadData.hospital_state || '',
                        pincode: String(leadData.hospital_pincode || ''),
                        phone: String(leadData.hospital_phone || ''),
                        email: extractEmail(leadData.hospital_email)
                    };

                    // Add alternate_number if present
                    if (leadData.alternate_number) {
                        transformedData.alternate_number = String(leadData.alternate_number);
                    }

                    // Generate lead_unique_id if missing (same pattern as handler)
                    if (!transformedData.lead_unique_id) {
                        const now = new Date();
                        const year = now.getFullYear();
                        const month = String(now.getMonth() + 1).padStart(2, '0');
                        const prefix = `L-${year}-${month}-`;
                        const monthStart = new Date(year, now.getMonth(), 1, 0, 0, 0, 0);
                        const nextMonthStart = new Date(year, now.getMonth() + 1, 1, 0, 0, 0, 0);
                        const countThisMonth = await ScellcareLead.countDocuments({
                            createdAt: { $gte: monthStart, $lt: nextMonthStart }
                        });
                        const seq = String(countThisMonth + 1).padStart(3, '0');
                        transformedData.lead_unique_id = `${prefix}${seq}`;
                    }

                    // Create core user with SCELLCARE_LEAD role (same as handler)
                    // const role_data: any = await getOne(Role, { code: 'SCELLCARE_LEAD' });
                    // if (role_data) {
                    //     const role: any = {
                    //         id: role_data?.id,
                    //         name: role_data?.name,
                    //         code: role_data?.code
                    //     };

                    //     const user_payload = {
                    //         role: role,
                    //         first_name: transformedData.mother_name || '',
                    //         email: transformedData.email,
                    //         mobile_number: transformedData.mobile_number
                    //     };

                    //     await createDocument(User, user_payload);
                    // }

                    // Finally, create the ScellcareLead document
                    await createDocument(ScellcareLead, transformedData);

                    console.log('created lead from upload ----------', transformedData.lead_unique_id);
                    success.push(i);
                } catch (err) {
                    errors.push({ Row: i, error: err });
                    console.log("--------error in error log-------", err)
                    continue;
                }
            }



            console.log("error_json_data", JSON.stringify(error_json_data));
            console.log("create_error_json_data", JSON.stringify(create_error_json_data));



            try {
                // var select = { id: true };
                var csv_payload: any = {
                    uploaded_file: uploaded_link,
                    succes_count: success.length,
                    failure_count: error_count,
                    total: excel_to_json?.length - 3,
                    module_name: 'Scellcare Lead Upload',
                    created_by_id: query?.created_by_id,
                    company_id: 1,
                };




                if (error_json_data.length > 0) {
                    let resp_url = await this.downloadScellcareLeadExcel({}, {}, error_json_data, create_error_json_data)
                    console.log('url=============>', resp_url?.url);
                    csv_payload['error_log_file'] = resp_url?.url;
                } else {
                    console.log('no errossss------------');
                }
                console.log("csv_payload=============>", csv_payload);
                await createDocument(Csv, csv_payload);



                // this.csvRepo.create(DBNAMES.DATABASE_URL, GlobalEnv.DATABASE_URL, select, payload);
            } catch (err) { }


            return {}

        } catch (err) {
            console.error("Service Error ======================", err)
            throw err;
        }
    }





    downloadSalesExecutiveExcel = async (query: any, body: any, error_data: any, create_error_json: any) => {
        try {
            var wb = new excel4node.Workbook();

            var styleHeading = wb.createStyle({
                alignment: {
                    horizontal: 'center'
                },
                font: {
                    size: 14,
                    bold: true
                },
                border: {
                    left: {
                        style: 'thin',
                        color: 'black',
                    },
                    right: {
                        style: 'thin',
                        color: 'black',
                    },
                    top: {
                        style: 'thin',
                        color: 'black',
                    },
                    bottom: {
                        style: 'thin',
                        color: 'black',
                    },
                    outline: false,
                },
                fill: {
                    type: "pattern",
                    patternType: 'solid',
                    fgColor: '#99ff99'
                }
            });
            var styleSubHeading = wb.createStyle({
                alignment: {
                    horizontal: 'center'
                },
                font: {
                    size: 14,
                    bold: true
                },
                border: {
                    left: {
                        style: 'thin',
                        color: 'black',
                    },
                    right: {
                        style: 'thin',
                        color: 'black',
                    },
                    top: {
                        style: 'thin',
                        color: 'black',
                    },
                    bottom: {
                        style: 'thin',
                        color: 'black',
                    },
                    outline: false,
                },
                fill: {
                    type: "pattern",
                    patternType: 'solid',
                    fgColor: '#ffff66'
                }
            });

            var csvScema: any = await this.salesExecutiveSchemaForCSV();

            await Promise.all([
                this.salesExecutiveTemplateSheet(wb, styleHeading, styleSubHeading, csvScema?.sales_executive_schema, error_data),
                this.salesExecutiveErrorSheet(wb, styleHeading, create_error_json),
            ]);

            const wb_buffer = await wb.writeToBuffer();
            const wb_buffer_base64 = wb_buffer.toString('base64');

            let fileupload_data = {
                filetype: "excel",
                module: "Sales Executive",
                base64_data: wb_buffer_base64,
                extension: ".xlsx"
            }

            var uploadFileResp = await this.file_upload(fileupload_data);
            let response = { url: uploadFileResp?.details?.data || "" }
            return response
        } catch (err) {
            console.error("Service Error ======================", err)
            throw err;
        }
    }

    async downloadPregenExcel(query: any, decoded: any) {
        try {
            let filterQuery: any = {};
            let and_conditions: any[] = [];

            if (query?.search) {
                and_conditions.push({
                    $or: [
                        { "first_name": { $regex: query.search, $options: "i" } },
                        { "last_name": { $regex: query.search, $options: "i" } },
                        { "mobile_number": { $regex: query.search, $options: "i" } },
                        { "email": { $regex: query.search, $options: "i" } }
                    ]
                });
                delete query.search;
            }

            if (!(typeof query?.status === "undefined")) {
                and_conditions.push({ enrollment_step: query.status });
                delete query.status;
            }

            if (decoded.role === "PREGEN") {
                and_conditions.push({ id: decoded.ID });
            }

            if (and_conditions.length > 0) {
                if (Object.keys(filterQuery).length > 0) {
                    filterQuery = {
                        $and: [...and_conditions, filterQuery]
                    };
                } else {
                    filterQuery = { $and: and_conditions };
                }
            }

            const sort: any = { createdAt: -1 };
            const clients: any[] = await Pregen.find(filterQuery).sort(sort).lean();

            if (!clients || clients.length === 0) {
                return { url: "" };
            }

            const wb = new excel4node.Workbook();
            const ws = wb.addWorksheet("Pregen Clients");

            const headers = [
                "Client ID",
                "Pregen ID",
                "Name",
                "DOB",
                "Gender",
                "Mobile",
                "Email",
                "Package",
                "Amount",
                "Payment Status",
                "Status",
                "Sample Type",
                "Collection DateTime"
            ];

            headers.forEach((h, idx) => {
                ws.cell(1, idx + 1).string(h);
            });

            let rowIndex = 2;
            clients.forEach((client: any) => {
                const fullName = [
                    client?.first_name,
                    client?.middle_name,
                    client?.last_name
                ]
                    .filter(Boolean)
                    .join(" ");

                const dob = client?.dob
                    ? new Date(client.dob).toISOString().split("T")[0]
                    : "";

                const collectionDateTime = client?.sample_collection?.collection_date_time
                    ? new Date(
                          client.sample_collection.collection_date_time
                      ).toISOString()
                    : "";

                const rowValues = [
                    client?.client_unique_id || "",
                    client?.pregen_unique_id || "",
                    fullName || "",
                    dob,
                    client?.gender || "",
                    client?.mobile_number || "",
                    client?.email || "",
                    client?.payment_package_type || "",
                    (client?.payment_amount ?? 0).toString(),
                    client?.payment_status || "",
                    client?.status || "",
                    client?.sample_collection?.sample_type || "",
                    collectionDateTime
                ];

                rowValues.forEach((val, colIdx) => {
                    ws.cell(rowIndex, colIdx + 1).string(String(val));
                });

                rowIndex += 1;
            });

            const wb_buffer = await wb.writeToBuffer();
            const wb_buffer_base64 = wb_buffer.toString("base64");

            const fileupload_data = {
                filetype: "excel",
                module: "Pregen",
                base64_data: wb_buffer_base64,
                extension: ".xlsx"
            };

            const uploadFileResp = await this.file_upload(fileupload_data);
            const response = { url: uploadFileResp?.details?.data || "" };
            return response;
        } catch (err) {
            console.error("Service Error ======================", err);
            throw err;
        }
    }


    async salesExecutiveTemplateSheet(wb: any, styleHeading: any, styleSubHeading: any, csvScema: any, error_data: any) {
        var ws = wb.addWorksheet('Sales Executive');

        var totalColumns = csvScema.map((o: any) => o.section_fields.length).reduce((sum: any, item: any) => sum + item);

        console.log("----total columns---", totalColumns)


        ws.cell(1, 1, 1, 1, true, true)
            .string(`Disclaimer:Please do not edit the headers i.e, from rows 1 to 3`)
            .style(styleHeading);
        ws.cell(1, 2, 1, totalColumns, true)
            .string(`Sales Executives`)
            .style(styleHeading);


        let et = 0;
        for (var i = 0; i < csvScema.length; i++) {
            let item = csvScema[i];
            let st = et + 1;
            if (item.section_fields.length > 0) {
                et += item.section_fields.length;
                ws.cell(2, st, 2, et, true).string(item.section_name)
                    .style(styleSubHeading);

                for (var j = 0; j < item.section_fields.length; j++) {
                    let sitem = item.section_fields[j];
                    let popup = Array.isArray(sitem?.comments) ? sitem?.comments[0] : sitem?.comments
                    let string_val = sitem.field_name
                    if (sitem?.mandatory) {
                        string_val = "*" + string_val
                    }
                    ws.cell(3, (st + j), 3, (st + j), true)
                        .string(string_val)
                        .style(styleSubHeading).comment(popup?.heading + "\n" + popup?.comment_text + "\n" + JSON.stringify(popup?.key_details));
                    // console.log("${this.colName((st+j)-1)}4",this.colName((st+j)-1));

                    switch (sitem.type) {
                        case "text": {
                            ws.addDataValidation({
                                type: 'textLength',
                                allowBlank: true,
                                prompt: sitem.input_info,
                                errorTitle: 'Invalid Option',
                                operator: 'greaterThanOrEqual',
                                formulas: [sitem?.min, sitem?.max],
                                error: sitem.error_info,
                                sqref: `${this.colName((st + j) - 1)}4:${this.colName((st + j) - 1)}100`
                            });
                            break;
                        }
                        case "dropdown": {
                            // console.log("-----------",st,sitem.type)
                            ws.addDataValidation({
                                type: 'list',
                                allowBlank: true,
                                prompt: sitem.input_info,
                                errorTitle: 'Invalid Option',
                                error: sitem.error_info,
                                showDropDown: true,
                                sqref: `${this.colName((st + j) - 1)}4:${this.colName((st + j) - 1)}100`,
                                formulas: [sitem.dropdown.slice(0, 40).toString()],
                            });
                            break;

                        }
                        case "decimal": {
                            // console.log("-----------",st,sitem.type)
                            ws.addDataValidation({
                                type: 'decimal',
                                allowBlank: true,
                                prompt: sitem.input_info,
                                errorTitle: 'Invalid Option',
                                error: sitem.error_info,
                                showDropDown: true,
                                sqref: `${this.colName((st + j) - 1)}4:${this.colName((st + j) - 1)}100`,
                                formulas: [sitem?.min, 999999],
                                // formulas: [sitem.dropdown.slice(0, 15).toString()],
                            });
                            break;
                        }
                        case "phone": {
                            ws.addDataValidation({
                                type: 'textLength',
                                allowBlank: true,
                                prompt: sitem.input_info,
                                errorTitle: 'Invalid Option',
                                operator: 'equal',
                                formulas: [10],
                                // formulas:[`AND(ISNUMBER(VALUE(${this.colName((st+j)-1)}4:${this.colName((st+j)-1)}100)))`],
                                error: sitem.error_info,
                                sqref: `${this.colName((st + j) - 1)}4:${this.colName((st + j) - 1)}100`
                            });
                            break;
                        }
                        case "date": {
                            ws.addDataValidation({
                                type: 'date',
                                allowBlank: false, // Allow empty cells
                                prompt: sitem.input_info, // Prompt message for the input
                                errorTitle: 'Invalid Date',
                                error: sitem.error_info, // Error message for invalid dates
                                formula1: 'AND(ISDATE(' + this.colName((st + j) - 1) + '4:' + this.colName((st + j) - 1) + '100), ' +
                                    'ISNUMBER(VALUE(MID(' + this.colName((st + j) - 1) + '4:' + this.colName((st + j) - 1) + '100, 1, 4))), ' +
                                    'MID(' + this.colName((st + j) - 1) + '4:' + this.colName((st + j) - 1) + '100, 5, 1) = "-", ' +
                                    'ISNUMBER(VALUE(MID(' + this.colName((st + j) - 1) + '4:' + this.colName((st + j) - 1) + '100, 6, 2))), ' +
                                    'MID(' + this.colName((st + j) - 1) + '4:' + this.colName((st + j) - 1) + '100, 8, 1) = "-", ' +
                                    'ISNUMBER(VALUE(MID(' + this.colName((st + j) - 1) + '4:' + this.colName((st + j) - 1) + '100, 9, 2)))',
                                sqref: `${this.colName((st + j) - 1)}4:${this.colName((st + j) - 1)}100` // Range of cells to apply validation
                            });
                            break;
                        }
                    }
                }
            }
        }


        for (var i = 1; i <= totalColumns; i++) {
            ws.column(i).setWidth(50);
        }

        const redColor = '#FF0000';
        if (error_data && error_data.length > 0) {
            // console.log("error_data==================>", error_data.length)
            // console.log("error_data==================>", JSON.stringify(error_data))
            // Iterate over each record in error_data and write it to the worksheet
            for (let i = 0; i < error_data.length; i++) {
                let rowData = error_data[i]; // Get the current record from error_data
                // Write rowData to the worksheet starting from row number 5
                console.log("rowData==================>", JSON.stringify(rowData))
                for (let col = 1; col <= rowData.length; col++) {
                    // console.log(5 + i, col, rowData[col - 1])
                    let value = rowData[col - 1];
                    let cell = ws.cell(4 + i, col);
                    if (value === null) {
                        cell.style({
                            fill: {
                                type: 'pattern',
                                patternType: 'solid',
                                fgColor: redColor
                            }
                        });
                    } else if (typeof value === 'string') {
                        cell.string(value); // Write string value to the cell
                    } else if (typeof value === 'number') {
                        cell.number(value); // Write number value to the cell
                    } else if (typeof value === 'boolean') {
                        cell.bool(value);
                    } else if (value?.hyperlink) {
                        cell.string(value?.hyperlink); // Write string value to the cell
                    } else if (typeof value === 'object') {
                        // console.log("ddddddddddddd",JSON.stringify(value))
                        // cell.string(JSON.stringify(value)); 
                        if (value instanceof Date) {
                            cell.date(value); // Write date object directly to the cell
                        }
                    } else {
                        // Handle other data types here, or simply leave the cell empty
                        cell.string(''); // Empty string for unsupported types
                    }

                }
            }
        }

        ws.column(4).freeze(4);


    }

    async salesExecutiveErrorSheet(wb: any, styleHeading: any, create_error_json: any) {
        // console.log("create_error_json ==> ", JSON.stringify(create_error_json))
        if (create_error_json?.length > 0) {
            var create_errors = wb.addWorksheet('errors');
            create_errors.cell(1, 1).string('S.no').style(styleHeading);
            create_errors.cell(1, 2).string('CHP Code').style(styleHeading);
            create_errors.cell(1, 3).string('Error').style(styleHeading);
            create_errors.cell(1, 4).string('Path').style(styleHeading);
            for (let i = 0; i < create_error_json.length; i++) {
                let ErrorObj = create_error_json[i];
                // console.log("cccccccccccccccccccccccccc", ErrorObj);
                create_errors.cell(i + 2, 1).number(i + 1);
                create_errors.cell(i + 2, 2).string(ErrorObj?.chp_code || '');
                create_errors.cell(i + 2, 3).string(ErrorObj.error);
                create_errors.cell(i + 2, 4).string(ErrorObj?.path || '');
            }
        }
    }

    async salesExecutiveSchemaForCSV() {

        let SalesExecutiveCsvSchema = [
            {
                section_name: 'Personal Information',
                section_fields: [
                    {
                        field_name: 'Full Name',
                        type: 'text',
                        min: 2,
                        max: 100,
                        mandatory: true,
                        input_info: 'Please enter the Full Name',
                        error_info: 'Full Name should contain atleast 2 characters',
                        comments: {
                            heading: 'Rules',
                            comment_text: 'Full Name should contain atleast 2 characters',
                            key_details: { model: 'sales_executive', field_key: 'full_name' },
                        },
                        prompt: 'enter the full name',
                        dropdown: [],
                    },
                    {
                        field_name: 'CHP Code',
                        type: 'text',
                        min: 1,
                        max: 50,
                        mandatory: true,
                        input_info: 'Please enter the CHP Code (e.g., CHP001)',
                        error_info: 'CHP Code is required',
                        comments: {
                            heading: 'Rules',
                            comment_text: 'CHP Code should be unique (e.g., CHP001)',
                            key_details: { model: 'sales_executive', field_key: 'chp_code' },
                        },
                        prompt: 'enter the CHP code',
                        dropdown: [],
                    },
                    {
                        field_name: 'Territory',
                        type: 'text',
                        min: 2,
                        max: 100,
                        mandatory: true,
                        input_info: 'Please enter the Territory (e.g., Mumbai Central)',
                        error_info: 'Territory should contain atleast 2 characters',
                        comments: {
                            heading: 'Rules',
                            comment_text: 'Territory should contain atleast 2 characters',
                            key_details: { model: 'sales_executive', field_key: 'territory' },
                        },
                        prompt: 'enter the territory',
                        dropdown: [],
                    },
                    {
                        field_name: 'Join Date',
                        type: 'date',
                        min: 0,
                        max: 0,
                        mandatory: true,
                        input_info: 'Please enter the Join Date (YYYY-MM-DD)',
                        error_info: 'Please enter a valid date in YYYY-MM-DD format',
                        comments: {
                            heading: 'Rules',
                            comment_text: 'Date format should be YYYY-MM-DD',
                            key_details: { model: 'sales_executive', field_key: 'join_date' },
                        },
                        prompt: 'enter the join date',
                        dropdown: [],
                    }
                ]
            },
            {
                section_name: 'Contact Information',
                section_fields: [
                    {
                        field_name: 'Primary Phone',
                        type: 'phone',
                        min: 10,
                        max: 10,
                        mandatory: true,
                        input_info: 'Please enter the Primary Phone Number',
                        error_info: 'Primary Phone Number should be 10 digits',
                        comments: {
                            heading: 'Rules',
                            comment_text: 'Primary Phone Number should be 10 digits',
                            key_details: { model: 'sales_executive', field_key: 'primary_phone' },
                        },
                        prompt: 'enter the primary phone number',
                        dropdown: [],
                    },
                    {
                        field_name: 'Alternative Phone',
                        type: 'phone',
                        min: 10,
                        max: 10,
                        mandatory: false,
                        input_info: 'Please enter the Alternative Phone Number',
                        error_info: 'Alternative Phone Number should be 10 digits',
                        comments: {
                            heading: 'Rules',
                            comment_text: 'Alternative Phone Number should be 10 digits',
                            key_details: { model: 'sales_executive', field_key: 'alternative_phone' },
                        },
                        prompt: 'enter the alternative phone number',
                        dropdown: [],
                    },
                    {
                        field_name: 'Email Address',
                        type: 'text',
                        min: 5,
                        max: 100,
                        mandatory: true,
                        input_info: 'Please enter the Email Address',
                        error_info: 'Email should be a valid email address',
                        comments: {
                            heading: 'Rules',
                            comment_text: 'Email should be a valid email address',
                            key_details: { model: 'sales_executive', field_key: 'email_address' },
                        },
                        prompt: 'enter the email address',
                        dropdown: [],
                    }
                ]
            },
            {
                section_name: 'Address Information',
                section_fields: [
                    {
                        field_name: 'Address',
                        type: 'text',
                        min: 5,
                        max: 500,
                        mandatory: true,
                        input_info: 'Please enter the Street Address',
                        error_info: 'Address should not exceed 500 characters',
                        comments: {
                            heading: 'Rules',
                            comment_text: 'Address should not exceed 500 characters',
                            key_details: { model: 'sales_executive', field_key: 'address' },
                        },
                        prompt: 'enter the street address',
                        dropdown: [],
                    },
                    {
                        field_name: 'City',
                        type: 'text',
                        min: 2,
                        max: 100,
                        mandatory: true,
                        input_info: 'Please enter the City',
                        error_info: 'City should contain atleast 2 characters',
                        comments: {
                            heading: 'Rules',
                            comment_text: 'City should contain atleast 2 characters',
                            key_details: { model: 'sales_executive', field_key: 'city' },
                        },
                        prompt: 'enter the city',
                        dropdown: [],
                    },
                    {
                        field_name: 'Pincode',
                        type: 'text',
                        min: 6,
                        max: 6,
                        mandatory: true,
                        input_info: 'Please enter the 6-digit Pincode',
                        error_info: 'Pincode should be 6 digits',
                        comments: {
                            heading: 'Rules',
                            comment_text: 'Pincode should be 6 digits',
                            key_details: { model: 'sales_executive', field_key: 'pincode' },
                        },
                        prompt: 'enter the 6-digit pincode',
                        dropdown: [],
                    },
                    {
                        field_name: 'State',
                        type: 'text',
                        min: 2,
                        max: 100,
                        mandatory: true,
                        input_info: 'Please enter the State',
                        error_info: 'State should contain atleast 2 characters',
                        comments: {
                            heading: 'Rules',
                            comment_text: 'State should contain atleast 2 characters',
                            key_details: { model: 'sales_executive', field_key: 'state' },
                        },
                        prompt: 'enter the state',
                        dropdown: [],
                    },
                    {
                        field_name: 'Country',
                        type: 'text',
                        min: 2,
                        max: 100,
                        mandatory: true,
                        input_info: 'Please enter the Country',
                        error_info: 'Country should contain atleast 2 characters',
                        comments: {
                            heading: 'Rules',
                            comment_text: 'Country should contain atleast 2 characters (default: India)',
                            key_details: { model: 'sales_executive', field_key: 'country' },
                        },
                        prompt: 'enter the country',
                        dropdown: [],
                    }
                ]
            },
            {
                section_name: 'Payment Packages',
                section_fields: [
                    {
                        field_name: 'Emerald (₹)',
                        type: 'decimal',
                        min: 0,
                        max: 999999,
                        mandatory: true,
                        input_info: 'Please enter the Emerald package amount',
                        error_info: 'Emerald amount should be a valid number',
                        comments: {
                            heading: 'Rules',
                            comment_text: 'Enter the Emerald package amount in rupees',
                            key_details: { model: 'sales_executive', field_key: 'payment_packages.emerald' },
                        },
                        prompt: 'enter the emerald package amount',
                        dropdown: [],
                    },
                    {
                        field_name: 'Sapphire (Life Time) (₹)',
                        type: 'decimal',
                        min: 0,
                        max: 999999,
                        mandatory: true,
                        input_info: 'Please enter the Sapphire package amount',
                        error_info: 'Sapphire amount should be a valid number',
                        comments: {
                            heading: 'Rules',
                            comment_text: 'Enter the Sapphire (Life Time) package amount in rupees',
                            key_details: { model: 'sales_executive', field_key: 'payment_packages.sapphire' },
                        },
                        prompt: 'enter the sapphire package amount',
                        dropdown: [],
                    },
                    {
                        field_name: 'Diamond (Life Time and Genomics) (₹)',
                        type: 'decimal',
                        min: 0,
                        max: 999999,
                        mandatory: true,
                        input_info: 'Please enter the Diamond package amount',
                        error_info: 'Diamond amount should be a valid number',
                        comments: {
                            heading: 'Rules',
                            comment_text: 'Enter the Diamond (Life Time and Genomics) package amount in rupees',
                            key_details: { model: 'sales_executive', field_key: 'payment_packages.diamond' },
                        },
                        prompt: 'enter the diamond package amount',
                        dropdown: [],
                    }
                ]
            },
            {
                section_name: 'Documents (Mandatory)',
                section_fields: [
                    {
                        field_name: 'Aadhaar Number',
                        type: 'text',
                        min: 12,
                        max: 12,
                        mandatory: true,
                        input_info: 'Please enter the 12-digit Aadhaar Number',
                        error_info: 'Aadhaar Number should be 12 digits',
                        comments: {
                            heading: 'Rules',
                            comment_text: 'Aadhaar Number should be exactly 12 digits',
                            key_details: { model: 'sales_executive', field_key: 'aadhaar' },
                        },
                        prompt: 'enter the 12-digit aadhaar number',
                        dropdown: [],
                    },
                    {
                        field_name: 'PAN Number',
                        type: 'text',
                        min: 10,
                        max: 10,
                        mandatory: true,
                        input_info: 'Please enter the 10-character PAN Number',
                        error_info: 'PAN Number should be 10 characters',
                        comments: {
                            heading: 'Rules',
                            comment_text: 'PAN Number should be exactly 10 characters',
                            key_details: { model: 'sales_executive', field_key: 'pan' },
                        },
                        prompt: 'enter the 10-character PAN number',
                        dropdown: [],
                    },
                    {
                        field_name: 'Passport Size Photograph',
                        type: 'text',
                        min: 0,
                        max: 0,
                        mandatory: true,
                        input_info: 'Please provide the image link of Front View in .jpg/.png format',
                        error_info: 'Invalid format. Please provide the image link in .jpg/.png format',
                        comments: {
                            heading: 'Rules',
                            comment_text: 'Please provide the image link of Front View in .jpg/.png format',
                            key_details: { model: 'sales_executive', field_key: 'passport_photo' },
                        },
                        prompt: 'enter the passport photo in .jpg/.png format',
                        dropdown: [],
                    }
                ]
            }
        ];

        let response = {
            sales_executive_schema: SalesExecutiveCsvSchema
        }

        return response;

    }

    async uploadSalesExecutiveExcel(query: any, uploaded_link_url: any) {
        try {
            // const { body, params, headers } = req;
            // let decoded = await jwtInstance.verify(headers.authorization.split(" ")[1]);
            // console.log("qqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq", query);

            let uploaded_link = uploaded_link_url
            // console.log("uploaded_link", uploaded_link);
            const excelHelper = new ExcelHelper();
            var excel_to_json: any = await excelHelper.readExcelFile(uploaded_link);

            var csvScema: any = await this.salesExecutiveSchemaForCSV();
            // console.log("ssssssssssssss", csvScema);

            var allSalesExecutiveColumnsFromcsvSchema: any[] = [];

            // Iterate over course_schema
            for (var a = 0; a < csvScema?.sales_executive_schema.length; a++) {
                for (var j = 0; j < csvScema?.sales_executive_schema[a].section_fields.length; j++) {

                    allSalesExecutiveColumnsFromcsvSchema.push(
                        csvScema?.sales_executive_schema[a].section_fields[j]
                    );
                }
            }



            // console.log("allSalesExecutiveColumnsFromcsvSchema",allSalesExecutiveColumnsFromcsvSchema);
            var salesExecutiveModels = [];
            var errors = [];
            var success = [];
            let error_json_data = []
            let create_error_json_data = []

            let success_records = []

            console.log("excel_to_json length--------", excel_to_json.length);

            // console.log("excel_to_json ----------", JSON.stringify(excel_to_json))
            for (var i = 3; i < excel_to_json.length; i++) {
                //   console.log("111111111111111111111111111111111111111111",i);
                // console.log("excel_to_json[i]", excel_to_json[i]);

                let mandatory_flag = false
                var sales_executive_row: any = {}
                // Iterate through all expected columns from schema, not just the Excel row length
                for (var j = 0; j < allSalesExecutiveColumnsFromcsvSchema.length; j++) {
                    // Get the cell value, defaulting to null/undefined if the Excel row is shorter
                    var cellValue = j < excel_to_json[i].length ? excel_to_json[i][j] : null;
                    // console.log("excel_to_json[i][j]", cellValue);
                    var keyInfo = allSalesExecutiveColumnsFromcsvSchema[j]?.comments?.key_details || allSalesExecutiveColumnsFromcsvSchema[j]?.comments[0]?.key_details;
                    // console.log("---------2",allSalesExecutiveColumnsFromcsvSchema[j]?.field_name,allSalesExecutiveColumnsFromcsvSchema[j]?.mandatory)
                    if (allSalesExecutiveColumnsFromcsvSchema[j]?.mandatory == true && (cellValue == undefined || cellValue == null || cellValue == "")) {
                        // console.log("errrrrrrrrrrrr", allSalesExecutiveColumnsFromcsvSchema[j]?.field_name, cellValue);
                        mandatory_flag = true
                        // Mark this specific cell as null in the row so template can highlight it in red
                        excel_to_json[i][j] = null;
                        errors.push({ Row: i - 3, error: `${allSalesExecutiveColumnsFromcsvSchema[j]?.field_name} cannot be null` })
                        create_error_json_data.push({
                            Row: i - 3,
                            chp_code: excel_to_json[i][1] || '',
                            error: `${allSalesExecutiveColumnsFromcsvSchema[j]?.field_name} cannot be null`,
                            path: `${this.colName(j)}${i + 1}`
                        })

                    } else {
                        if (cellValue == undefined || cellValue == null || cellValue == "") {
                            cellValue = ""
                        }
                        // Update the Excel row array if needed for consistency
                        if (j < excel_to_json[i].length) {
                            excel_to_json[i][j] = cellValue;
                        }
                    }
                    switch (keyInfo?.model) {
                        case "sales_executive": {
                            if (keyInfo?.field_key && cellValue != null && cellValue !== "" && cellValue !== undefined) {
                                sales_executive_row[keyInfo?.field_key] = cellValue;
                            }
                            break;
                        }
                    }
                }
                // console.log("sales_executive_row", sales_executive_row, mandatory_flag);

                if (mandatory_flag == false) {
                    salesExecutiveModels.push(sales_executive_row);
                }

                if (mandatory_flag) {
                    error_json_data.push(excel_to_json[i])
                    console.log("skipped that record...")
                    continue
                } else {
                    success_records.push(excel_to_json[i])
                }

            }
            let error_count = error_json_data.length;
            console.log("salesExecutiveModels", salesExecutiveModels);

            // Helper function to format date to Date object
            const formatDate = (date: any): Date | null => {
                if (!date) return null;
                if (date instanceof Date) {
                    return date;
                }
                const parsedDate = new Date(date);
                if (isNaN(parsedDate.getTime())) return null;
                return parsedDate;
            };

            // Helper function to extract email from object or string
            const extractEmail = (email: any): string => {
                if (!email) return '';
                if (typeof email === 'object' && email.text) {
                    return email.text;
                }
                return String(email);
            };

            for (var i = 0; i < salesExecutiveModels.length; i++) {
                try {
                    var salesExecutiveData = salesExecutiveModels[i];

                    // First, check if sales executive already exists by chp_code
                    const chpCodeForCheck = String(salesExecutiveData.chp_code || '').trim();
                    if (chpCodeForCheck) {
                        const existingSalesExecutive = await getOne(SalesExecutive, { chp_code: chpCodeForCheck });
                        if (existingSalesExecutive) {
                            errors.push({ Row: i, error: 'Sales Executive with this CHP Code Already Exists' });
                            create_error_json_data.push({
                                Row: i,
                                chp_code: salesExecutiveData.chp_code || '',
                                error: 'Sales Executive with this CHP Code Already Exists'
                            });
                            error_count += 1;
                            continue;
                        }
                    }

                    // Transform flat structure to SalesExecutive model structure
                    var transformedData: any = {
                        full_name: salesExecutiveData.full_name || '',
                        chp_code: chpCodeForCheck,
                        territory: salesExecutiveData.territory || '',
                        join_date: formatDate(salesExecutiveData.join_date),
                        primary_phone: String(salesExecutiveData.primary_phone || ''),
                        email_address: extractEmail(salesExecutiveData.email_address),
                        address: salesExecutiveData.address || '',
                        pincode: String(salesExecutiveData.pincode || ''),
                        city: salesExecutiveData.city || '',
                        state: salesExecutiveData.state || '',
                        country: salesExecutiveData.country || '',
                        aadhaar: String(salesExecutiveData.aadhaar || ''),
                        pan: String(salesExecutiveData.pan || ''),
                        passport_photo: salesExecutiveData.passport_photo || '',
                        payment_packages: {
                            emerald: salesExecutiveData['payment_packages.emerald'] || salesExecutiveData.payment_packages?.emerald || 0,
                            sapphire: salesExecutiveData['payment_packages.sapphire'] || salesExecutiveData.payment_packages?.sapphire || 0,
                            diamond: salesExecutiveData['payment_packages.diamond'] || salesExecutiveData.payment_packages?.diamond || 0
                        },
                        is_active: true,
                        created_by_id: query?.created_by_id || 1
                    };

                    // Add alternative_phone if present (can come as alternate_phone or alternative_phone)
                    if (salesExecutiveData.alternative_phone) {
                        transformedData.alternative_phone = String(salesExecutiveData.alternative_phone);
                    } else if (salesExecutiveData.alternate_phone) {
                        transformedData.alternative_phone = String(salesExecutiveData.alternate_phone);
                    }

                    // Finally, create the SalesExecutive document
                    await createDocument(SalesExecutive, transformedData);

                    console.log('created sales executive from upload ----------', transformedData.chp_code);
                    success.push(i);
                } catch (err) {
                    errors.push({ Row: i, error: err });
                    console.log("--------error in error log-------", err)
                    continue;
                }
            }



            console.log("error_json_data", JSON.stringify(error_json_data));
            console.log("create_error_json_data", JSON.stringify(create_error_json_data));



            try {
                // var select = { id: true };
                var csv_payload: any = {
                    uploaded_file: uploaded_link,
                    succes_count: success.length,
                    failure_count: error_count,
                    total: excel_to_json?.length - 3,
                    module_name: 'Sales Executive Upload',
                    created_by_id: query?.created_by_id,
                    company_id: 1,
                };




                if (error_json_data.length > 0) {
                    let resp_url = await this.downloadSalesExecutiveExcel({}, {}, error_json_data, create_error_json_data)
                    console.log('url=============>', resp_url?.url);
                    csv_payload['error_log_file'] = resp_url?.url;
                } else {
                    console.log('no errossss------------');
                }
                console.log("csv_payload=============>", csv_payload);
                await createDocument(Csv, csv_payload);



                // this.csvRepo.create(DBNAMES.DATABASE_URL, GlobalEnv.DATABASE_URL, select, payload);
            } catch (err) { }


            return {}

        } catch (err) {
            console.error("Service Error ======================", err)
            throw err;
        }
    }


        downloadHospitalExcel = async (query: any, body: any, error_data: any, create_error_json: any) => {
        try {
            var wb = new excel4node.Workbook();

            var styleHeading = wb.createStyle({
                alignment: {
                    horizontal: 'center'
                },
                font: {
                    size: 14,
                    bold: true
                },
                border: {
                    left: {
                        style: 'thin',
                        color: 'black',
                    },
                    right: {
                        style: 'thin',
                        color: 'black',
                    },
                    top: {
                        style: 'thin',
                        color: 'black',
                    },
                    bottom: {
                        style: 'thin',
                        color: 'black',
                    },
                    outline: false,
                },
                fill: {
                    type: "pattern",
                    patternType: 'solid',
                    fgColor: '#99ff99'
                }
            });
            var styleSubHeading = wb.createStyle({
                alignment: {
                    horizontal: 'center'
                },
                font: {
                    size: 14,
                    bold: true
                },
                border: {
                    left: {
                        style: 'thin',
                        color: 'black',
                    },
                    right: {
                        style: 'thin',
                        color: 'black',
                    },
                    top: {
                        style: 'thin',
                        color: 'black',
                    },
                    bottom: {
                        style: 'thin',
                        color: 'black',
                    },
                    outline: false,
                },
                fill: {
                    type: "pattern",
                    patternType: 'solid',
                    fgColor: '#ffff66'
                }
            });

            var csvScema: any = await this.hospitalSchemaForCSV();

            await Promise.all([
                this.hospitalTemplateSheet(wb, styleHeading, styleSubHeading, csvScema?.hospital_schema, error_data),
                this.hospitalErrorSheet(wb, styleHeading, create_error_json),
            ]);

            const wb_buffer = await wb.writeToBuffer();
            const wb_buffer_base64 = wb_buffer.toString('base64');

            let fileupload_data = {
                filetype: "excel",
                module: "Hospital",
                base64_data: wb_buffer_base64,
                extension: ".xlsx"
            }

            var uploadFileResp = await this.file_upload(fileupload_data);
            let response = { url: uploadFileResp?.details?.data }
            return response
        } catch (err) {
            console.error("Service Error ======================", err)
            throw err;
        }
    }


    async hospitalTemplateSheet(wb: any, styleHeading: any, styleSubHeading: any, csvScema: any, error_data: any) {
        var ws = wb.addWorksheet('Hospital');

        var totalColumns = csvScema.map((o: any) => o.section_fields.length).reduce((sum: any, item: any) => sum + item);

        console.log("----total columns---", totalColumns)


        ws.cell(1, 1, 1, 1, true, true)
            .string(`Disclaimer:Please do not edit the headers i.e, from rows 1 to 3`)
            .style(styleHeading);
        ws.cell(1, 2, 1, totalColumns, true)
            .string(`Hospitals`)
            .style(styleHeading);


        let et = 0;
        for (var i = 0; i < csvScema.length; i++) {
            let item = csvScema[i];
            let st = et + 1;
            if (item.section_fields.length > 0) {
                et += item.section_fields.length;
                ws.cell(2, st, 2, et, true).string(item.section_name)
                    .style(styleSubHeading);

                for (var j = 0; j < item.section_fields.length; j++) {
                    let sitem = item.section_fields[j];
                    let popup = Array.isArray(sitem?.comments) ? sitem?.comments[0] : sitem?.comments
                    let string_val = sitem.field_name
                    if (sitem?.mandatory) {
                        string_val = "*" + string_val
                    }
                    ws.cell(3, (st + j), 3, (st + j), true)
                        .string(string_val)
                        .style(styleSubHeading).comment(popup?.heading + "\n" + popup?.comment_text + "\n" + JSON.stringify(popup?.key_details));
                    // console.log("${this.colName((st+j)-1)}4",this.colName((st+j)-1));

                    switch (sitem.type) {
                        case "text": {
                            ws.addDataValidation({
                                type: 'textLength',
                                allowBlank: true,
                                prompt: sitem.input_info,
                                errorTitle: 'Invalid Option',
                                operator: 'greaterThanOrEqual',
                                formulas: [sitem?.min, sitem?.max],
                                error: sitem.error_info,
                                sqref: `${this.colName((st + j) - 1)}4:${this.colName((st + j) - 1)}100`
                            });
                            break;
                        }
                        case "dropdown": {
                            // console.log("-----------",st,sitem.type)
                            ws.addDataValidation({
                                type: 'list',
                                allowBlank: true,
                                prompt: sitem.input_info,
                                errorTitle: 'Invalid Option',
                                error: sitem.error_info,
                                showDropDown: true,
                                sqref: `${this.colName((st + j) - 1)}4:${this.colName((st + j) - 1)}100`,
                                formulas: [sitem.dropdown.slice(0, 40).toString()],
                            });
                            break;

                        }
                        case "decimal": {
                            // console.log("-----------",st,sitem.type)
                            ws.addDataValidation({
                                type: 'decimal',
                                allowBlank: true,
                                prompt: sitem.input_info,
                                errorTitle: 'Invalid Option',
                                error: sitem.error_info,
                                showDropDown: true,
                                sqref: `${this.colName((st + j) - 1)}4:${this.colName((st + j) - 1)}100`,
                                formulas: [sitem?.min, 999999],
                                // formulas: [sitem.dropdown.slice(0, 15).toString()],
                            });
                            break;
                        }
                        case "phone": {
                            ws.addDataValidation({
                                type: 'textLength',
                                allowBlank: true,
                                prompt: sitem.input_info,
                                errorTitle: 'Invalid Option',
                                operator: 'equal',
                                formulas: [10],
                                // formulas:[`AND(ISNUMBER(VALUE(${this.colName((st+j)-1)}4:${this.colName((st+j)-1)}100)))`],
                                error: sitem.error_info,
                                sqref: `${this.colName((st + j) - 1)}4:${this.colName((st + j) - 1)}100`
                            });
                            break;
                        }
                        case "date": {
                            ws.addDataValidation({
                                type: 'date',
                                allowBlank: false, // Allow empty cells
                                prompt: sitem.input_info, // Prompt message for the input
                                errorTitle: 'Invalid Date',
                                error: sitem.error_info, // Error message for invalid dates
                                formula1: 'AND(ISDATE(' + this.colName((st + j) - 1) + '4:' + this.colName((st + j) - 1) + '100), ' +
                                    'ISNUMBER(VALUE(MID(' + this.colName((st + j) - 1) + '4:' + this.colName((st + j) - 1) + '100, 1, 4))), ' +
                                    'MID(' + this.colName((st + j) - 1) + '4:' + this.colName((st + j) - 1) + '100, 5, 1) = "-", ' +
                                    'ISNUMBER(VALUE(MID(' + this.colName((st + j) - 1) + '4:' + this.colName((st + j) - 1) + '100, 6, 2))), ' +
                                    'MID(' + this.colName((st + j) - 1) + '4:' + this.colName((st + j) - 1) + '100, 8, 1) = "-", ' +
                                    'ISNUMBER(VALUE(MID(' + this.colName((st + j) - 1) + '4:' + this.colName((st + j) - 1) + '100, 9, 2)))',
                                sqref: `${this.colName((st + j) - 1)}4:${this.colName((st + j) - 1)}100` // Range of cells to apply validation
                            });
                            break;
                        }
                    }
                }
            }
        }


        for (var i = 1; i <= totalColumns; i++) {
            ws.column(i).setWidth(50);
        }

        const redColor = '#FF0000';
        if (error_data && error_data.length > 0) {
            // console.log("error_data==================>", error_data.length)
            // console.log("error_data==================>", JSON.stringify(error_data))
            // Iterate over each record in error_data and write it to the worksheet
            for (let i = 0; i < error_data.length; i++) {
                let rowData = error_data[i]; // Get the current record from error_data
                // Write rowData to the worksheet starting from row number 5
                console.log("rowData==================>", JSON.stringify(rowData))
                for (let col = 1; col <= rowData.length; col++) {
                    // console.log(5 + i, col, rowData[col - 1])
                    let value = rowData[col - 1];
                    let cell = ws.cell(4 + i, col);
                    if (value === null) {
                        cell.style({
                            fill: {
                                type: 'pattern',
                                patternType: 'solid',
                                fgColor: redColor
                            }
                        });
                    } else if (typeof value === 'string') {
                        cell.string(value); // Write string value to the cell
                    } else if (typeof value === 'number') {
                        cell.number(value); // Write number value to the cell
                    } else if (typeof value === 'boolean') {
                        cell.bool(value);
                    } else if (value?.hyperlink) {
                        cell.string(value?.hyperlink); // Write string value to the cell
                    } else if (typeof value === 'object') {
                        // console.log("ddddddddddddd",JSON.stringify(value))
                        // cell.string(JSON.stringify(value)); 
                        if (value instanceof Date) {
                            cell.date(value); // Write date object directly to the cell
                        }
                    } else {
                        // Handle other data types here, or simply leave the cell empty
                        cell.string(''); // Empty string for unsupported types
                    }

                }
            }
        }

        ws.column(4).freeze(4);


    }

    async hospitalErrorSheet(wb: any, styleHeading: any, create_error_json: any) {
        // console.log("create_error_json ==> ", JSON.stringify(create_error_json))
        if (create_error_json?.length > 0) {
            var create_errors = wb.addWorksheet('errors');
            create_errors.cell(1, 1).string('S.no').style(styleHeading);
            create_errors.cell(1, 2).string('Hospital Name').style(styleHeading);
            create_errors.cell(1, 3).string('Error').style(styleHeading);
            create_errors.cell(1, 4).string('Path').style(styleHeading);
            for (let i = 0; i < create_error_json.length; i++) {
                let ErrorObj = create_error_json[i];
                // console.log("cccccccccccccccccccccccccc", ErrorObj);
                create_errors.cell(i + 2, 1).number(i + 1);
                create_errors.cell(i + 2, 2).string(ErrorObj?.hospital_name || '');
                create_errors.cell(i + 2, 3).string(ErrorObj.error);
                create_errors.cell(i + 2, 4).string(ErrorObj?.path || '');
            }
        }
    }

    async pregenCreateSchemaForCSV() {
        let PregenCreateCsvSchema = [
            {
                section_name: 'Patient Demographics',
                section_fields: [
                    {
                        field_name: 'First Name',
                        type: 'text',
                        min: 1,
                        max: 100,
                        mandatory: true,
                        input_info: 'Please enter First Name',
                        error_info: 'First Name is required',
                        comments: { heading: 'Rules', comment_text: 'First Name is mandatory', key_details: { model: 'pregen', field_key: 'first_name' } },
                        prompt: 'enter first name',
                        dropdown: [],
                    },
                    {
                        field_name: 'Middle Name',
                        type: 'text',
                        min: 0,
                        max: 100,
                        mandatory: false,
                        input_info: 'Enter middle name',
                        error_info: '',
                        comments: { heading: 'Rules', comment_text: 'Optional', key_details: { model: 'pregen', field_key: 'middle_name' } },
                        prompt: 'enter middle name',
                        dropdown: [],
                    },
                    {
                        field_name: 'Last Name',
                        type: 'text',
                        min: 1,
                        max: 100,
                        mandatory: true,
                        input_info: 'Please enter Last Name',
                        error_info: 'Last Name is required',
                        comments: { heading: 'Rules', comment_text: 'Last Name is mandatory', key_details: { model: 'pregen', field_key: 'last_name' } },
                        prompt: 'enter last name',
                        dropdown: [],
                    },
                    {
                        field_name: 'Date of Birth',
                        type: 'date',
                        min: 0,
                        max: 0,
                        mandatory: true,
                        input_info: 'Please enter Date of Birth (YYYY-MM-DD)',
                        error_info: 'Date of Birth is required',
                        comments: { heading: 'Rules', comment_text: 'Date of Birth is mandatory', key_details: { model: 'pregen', field_key: 'dob' } },
                        prompt: 'enter date of birth',
                        dropdown: [],
                    },
                    {
                        field_name: 'Mobile Number',
                        type: 'phone',
                        min: 10,
                        max: 10,
                        mandatory: true,
                        input_info: 'Please enter 10-digit Mobile Number',
                        error_info: 'Mobile Number should be 10 digits',
                        comments: { heading: 'Rules', comment_text: 'Mobile Number is mandatory, 10 digits', key_details: { model: 'pregen', field_key: 'mobile_number' } },
                        prompt: 'enter mobile number',
                        dropdown: [],
                    },
                    
                    {
                        field_name: 'Gender',
                        type: 'text',
                        min: 0,
                        max: 50,
                        mandatory: false,
                        input_info: 'Enter gender',
                        error_info: '',
                        comments: { heading: 'Rules', comment_text: 'Optional', key_details: { model: 'pregen', field_key: 'gender' } },
                        prompt: 'enter gender',
                        dropdown: [],
                    },
                    {
                        field_name: 'Email',
                        type: 'text',
                        min: 0,
                        max: 120,
                        mandatory: false,
                        input_info: 'Enter email address',
                        error_info: '',
                        comments: { heading: 'Rules', comment_text: 'Optional', key_details: { model: 'pregen', field_key: 'email' } },
                        prompt: 'enter email',
                        dropdown: [],
                    },
                ],
            },
            {
                section_name: 'Address',
                section_fields: [
                    { field_name: 'Street No.', type: 'text', min: 0, max: 100, mandatory: false, input_info: 'Enter street number', error_info: '', comments: { heading: 'Rules', comment_text: 'Optional', key_details: { model: 'pregen', field_key: 'street_no' } }, prompt: 'Enter street number', dropdown: [] },
                    { field_name: 'Block', type: 'text', min: 0, max: 100, mandatory: false, input_info: 'Enter block', error_info: '', comments: { heading: 'Rules', comment_text: 'Optional', key_details: { model: 'pregen', field_key: 'block' } }, prompt: 'Enter block', dropdown: [] },
                    { field_name: 'Area', type: 'text', min: 0, max: 100, mandatory: false, input_info: 'Enter area', error_info: '', comments: { heading: 'Rules', comment_text: 'Optional', key_details: { model: 'pregen', field_key: 'area' } }, prompt: 'Enter area', dropdown: [] },
                    { field_name: 'City', type: 'text', min: 0, max: 100, mandatory: false, input_info: 'Enter city', error_info: '', comments: { heading: 'Rules', comment_text: 'Optional', key_details: { model: 'pregen', field_key: 'city' } }, prompt: 'Enter city', dropdown: [] },
                    { field_name: 'State', type: 'text', min: 0, max: 100, mandatory: false, input_info: 'Enter state', error_info: '', comments: { heading: 'Rules', comment_text: 'Optional', key_details: { model: 'pregen', field_key: 'state' } }, prompt: 'Enter state', dropdown: [] },
                    { field_name: 'Pincode', type: 'text', min: 0, max: 20, mandatory: false, input_info: 'Enter pincode', error_info: '', comments: { heading: 'Rules', comment_text: 'Optional', key_details: { model: 'pregen', field_key: 'pincode' } }, prompt: 'Enter pincode', dropdown: [] },
                ],
            },
        ];
        return { pregen_create_schema: PregenCreateCsvSchema };
    }

    downloadPregenCreateExcel = async (query: any, body: any, error_data: any, create_error_json: any) => {
        try {
            var wb = new excel4node.Workbook();
            var styleHeading = wb.createStyle({
                alignment: { horizontal: 'center' },
                font: { size: 14, bold: true },
                border: { left: { style: 'thin', color: 'black' }, right: { style: 'thin', color: 'black' }, top: { style: 'thin', color: 'black' }, bottom: { style: 'thin', color: 'black' }, outline: false },
                fill: { type: 'pattern', patternType: 'solid', fgColor: '#99ff99' },
            });
            var styleSubHeading = wb.createStyle({
                alignment: { horizontal: 'center' },
                font: { size: 14, bold: true },
                border: { left: { style: 'thin', color: 'black' }, right: { style: 'thin', color: 'black' }, top: { style: 'thin', color: 'black' }, bottom: { style: 'thin', color: 'black' }, outline: false },
                fill: { type: 'pattern', patternType: 'solid', fgColor: '#ffff66' },
            });
            var csvScema: any = await this.pregenCreateSchemaForCSV();
            await Promise.all([
                this.pregenCreateTemplateSheet(wb, styleHeading, styleSubHeading, csvScema?.pregen_create_schema, error_data),
                this.pregenCreateErrorSheet(wb, styleHeading, create_error_json),
            ]);
            const wb_buffer = await wb.writeToBuffer();
            const wb_buffer_base64 = wb_buffer.toString('base64');
            let fileupload_data = { filetype: 'excel', module: 'Pregen', base64_data: wb_buffer_base64, extension: '.xlsx' };
            var uploadFileResp = await this.file_upload(fileupload_data);
            return { url: uploadFileResp?.details?.data };
        } catch (err) {
            console.error('Service Error downloadPregenCreateExcel ======================', err);
            throw err;
        }
    }

    async pregenCreateTemplateSheet(wb: any, styleHeading: any, styleSubHeading: any, csvScema: any, error_data: any) {
        var ws = wb.addWorksheet('Pregen');
        var totalColumns = csvScema.map((o: any) => o.section_fields.length).reduce((sum: any, item: any) => sum + item);
        ws.cell(1, 1, 1, 1, true, true).string('Disclaimer: Please do not edit the headers i.e, from rows 1 to 3').style(styleHeading);
        ws.cell(1, 2, 1, totalColumns, true).string('Pregen').style(styleHeading);
        let et = 0;
        for (var i = 0; i < csvScema.length; i++) {
            let item = csvScema[i];
            let st = et + 1;
            if (item.section_fields.length > 0) {
                et += item.section_fields.length;
                ws.cell(2, st, 2, et, true).string(item.section_name).style(styleSubHeading);
                for (var j = 0; j < item.section_fields.length; j++) {
                    let sitem = item.section_fields[j];
                    let popup = Array.isArray(sitem?.comments) ? sitem?.comments[0] : sitem?.comments;
                    let string_val = sitem.field_name;
                    if (sitem?.mandatory) string_val = '*' + string_val;
                    ws.cell(3, st + j, 3, st + j, true).string(string_val).style(styleSubHeading).comment((popup?.heading || '') + '\n' + (popup?.comment_text || '') + '\n' + JSON.stringify(popup?.key_details || {}));
                    switch (sitem.type) {
                        case 'text':
                            ws.addDataValidation({ type: 'textLength', allowBlank: true, prompt: sitem.input_info, errorTitle: 'Invalid Option', operator: 'greaterThanOrEqual', formulas: [sitem?.min ?? 0, sitem?.max ?? 500], error: sitem.error_info || 'Invalid', sqref: `${this.colName((st + j) - 1)}4:${this.colName((st + j) - 1)}100` });
                            break;
                        case 'phone':
                            ws.addDataValidation({ type: 'textLength', allowBlank: true, prompt: sitem.input_info, errorTitle: 'Invalid Option', operator: 'equal', formulas: [10], error: sitem.error_info || 'Invalid', sqref: `${this.colName((st + j) - 1)}4:${this.colName((st + j) - 1)}100` });
                            break;
                        case 'date':
                            ws.addDataValidation({ type: 'date', allowBlank: false, prompt: sitem.input_info, errorTitle: 'Invalid Date', error: sitem.error_info || 'Invalid', formula1: 'AND(ISDATE(' + this.colName((st + j) - 1) + '4:' + this.colName((st + j) - 1) + '100))', sqref: `${this.colName((st + j) - 1)}4:${this.colName((st + j) - 1)}100` });
                            break;
                    }
                }
            }
        }
        for (var i = 1; i <= totalColumns; i++) ws.column(i).setWidth(50);
        const redColor = '#FF0000';
        if (error_data && error_data.length > 0) {
            for (let i = 0; i < error_data.length; i++) {
                let rowData = error_data[i];
                for (let col = 1; col <= rowData.length; col++) {
                    let value = rowData[col - 1];
                    let cell = ws.cell(4 + i, col);
                    if (value === null) cell.style({ fill: { type: 'pattern', patternType: 'solid', fgColor: redColor } });
                    else if (typeof value === 'string') cell.string(value);
                    else if (typeof value === 'number') cell.number(value);
                    else if (value instanceof Date) cell.date(value);
                    else if (value?.hyperlink) cell.string(value?.hyperlink);
                    else cell.string('');
                }
            }
        }
        ws.column(4).freeze(4);
    }

    async pregenCreateErrorSheet(wb: any, styleHeading: any, create_error_json: any) {
        if (create_error_json?.length > 0) {
            var create_errors = wb.addWorksheet('errors');
            create_errors.cell(1, 1).string('S.no').style(styleHeading);
            create_errors.cell(1, 2).string('First Name').style(styleHeading);
            create_errors.cell(1, 3).string('Error').style(styleHeading);
            create_errors.cell(1, 4).string('Path').style(styleHeading);
            for (let i = 0; i < create_error_json.length; i++) {
                let ErrorObj = create_error_json[i];
                create_errors.cell(i + 2, 1).number(i + 1);
                create_errors.cell(i + 2, 2).string(ErrorObj?.first_name || '');
                create_errors.cell(i + 2, 3).string(ErrorObj.error);
                create_errors.cell(i + 2, 4).string(ErrorObj?.path || '');
            }
        }
    }

    async uploadPregenCreateExcel(query: any, uploaded_link_url: string) {
        try {
            const excelHelper = new ExcelHelper();
            const excel_to_json: any = await excelHelper.readExcelFile(uploaded_link_url);
            const csvScema: any = await this.pregenCreateSchemaForCSV();
            const allColumns: any[] = [];
            for (const section of csvScema?.pregen_create_schema || []) {
                for (const f of section.section_fields || []) allColumns.push(f);
            }
            const pregenModels: any[] = [];
            const error_json_data: any[] = [];
            const create_error_json_data: any[] = [];

            for (let i = 3; i < excel_to_json.length; i++) {
                let mandatory_flag = false;
                const row: any = {};
                for (let j = 0; j < allColumns.length; j++) {
                    let cellValue = j < excel_to_json[i].length ? excel_to_json[i][j] : null;
                    const keyInfo = allColumns[j]?.comments?.key_details || allColumns[j]?.comments?.[0]?.key_details;
                    if (allColumns[j]?.mandatory === true && (cellValue == null || cellValue === '')) {
                        mandatory_flag = true;
                        excel_to_json[i][j] = null;
                        create_error_json_data.push({
                            Row: i + 1,
                            first_name: (excel_to_json[i][0] != null && excel_to_json[i][0] !== '') ? String(excel_to_json[i][0]) : '',
                            error: `${allColumns[j]?.field_name} cannot be null`,
                            path: `${this.colName(j)}${i + 1}`
                        });
                    } else {
                        if (cellValue == null || cellValue === '') cellValue = '';
                        if (j < excel_to_json[i].length) excel_to_json[i][j] = cellValue;
                    }
                    if (keyInfo?.model === 'pregen' && keyInfo?.field_key && cellValue != null && cellValue !== '' && cellValue !== undefined) {
                        row[keyInfo.field_key] = cellValue;
                    }
                }
                if (mandatory_flag) {
                    error_json_data.push(excel_to_json[i]);
                } else {
                    pregenModels.push(row);
                }
            }

            const formatDate = (date: any): Date | null => {
                if (!date) return null;
                if (date instanceof Date) return date;
                const parsed = new Date(date);
                return isNaN(parsed.getTime()) ? null : parsed;
            };
            const extractEmail = (email: any): string => {
                if (!email) return '';
                if (typeof email === 'object' && email.text) return email.text;
                return String(email);
            };

            let successCount = 0;
            for (let i = 0; i < pregenModels.length; i++) {
                try {
                    const row = pregenModels[i];
                    const emailForCheck = extractEmail(row.email);
                    const mobileForCheck = String(row.mobile_number || '').trim();
                    const orConditions: any[] = [];
                    if (emailForCheck) orConditions.push({ email: emailForCheck });
                    if (mobileForCheck) orConditions.push({ mobile_number: mobileForCheck });
                    if (orConditions.length > 0) {
                        const existing = await getOne(Pregen, { $or: orConditions });
                        if (existing) {
                            create_error_json_data.push({ Row: 4 + i, first_name: row.first_name || '', error: 'User Already Exists (email or mobile)' });
                            continue;
                        }
                    }

                    const body: any = {
                        first_name: row.first_name || '',
                        last_name: row.last_name || '',
                        dob: formatDate(row.dob),
                        mobile_number: mobileForCheck,
                        middle_name: row.middle_name || '',
                        gender: row.gender || '',
                        email: emailForCheck || '',
                        source: 'portal',
                        status: 'new',
                        created_by_id: query?.created_by_id || 1,
                        createdAt: new Date(),
                    };

                    if (row.street_no || row.block || row.area || row.city || row.state || row.pincode) {
                        body.address = {
                            street_no: row.street_no || '',
                            block: row.block || '',
                            area: row.area || '',
                            city: row.city || '',
                            state: row.state || '',
                            pincode: row.pincode || '',
                        };
                    }

                    if (!body.pregen_unique_id) {
                        console.log(" generating body.pregen_unique_id");
                        const now = new Date();
                        const year = now.getFullYear();
                        const month = String(now.getMonth() + 1).padStart(2, '0');
                        const prefix = `P-${year}-${month}-`;
                        const escapedPrefix = prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                        const allRecords = await Pregen.find({ pregen_unique_id: { $regex: `^${escapedPrefix}\\d+$`, $options: '' } }, { pregen_unique_id: 1 }).lean();
                        let maxSeq = 0;
                        for (const rec of allRecords || []) {
                            if (rec.pregen_unique_id && typeof rec.pregen_unique_id === 'string') {
                                const seqStr = rec.pregen_unique_id.split('-').pop();
                                if (seqStr && /^\d+$/.test(seqStr)) {
                                    const n = parseInt(seqStr, 10);
                                    if (!isNaN(n) && n > maxSeq) maxSeq = n;
                                }
                            }
                        }
                        const nextSeq = maxSeq + 1;
                        body.pregen_unique_id = `${prefix}${nextSeq < 1000 ? String(nextSeq).padStart(3, '0') : String(nextSeq)}`;
                    }

                    console.log(" body.pregen_unique_id", body.pregen_unique_id);

                    await createDocument(Pregen, body);
                    successCount++;
                } catch (err) {
                    create_error_json_data.push({ Row: 4 + i, first_name: pregenModels[i]?.first_name || '', error: String(err) });
                }
            }

            try {
                const totalRows = Math.max(0, (excel_to_json?.length || 0) - 3);
                const csv_payload: any = {
                    uploaded_file: uploaded_link_url,
                    succes_count: successCount,
                    failure_count: totalRows - successCount,
                    total: totalRows,
                    module_name: 'Pregen Upload',
                    created_by_id: query?.created_by_id,
                    company_id: 1,
                };
                if (create_error_json_data.length > 0) {
                    const error_rows = error_json_data.length ? error_json_data : [];
                    const resp_url = await this.downloadPregenCreateExcel({}, {}, error_rows, create_error_json_data);
                    csv_payload['error_log_file'] = resp_url?.url;
                }
                await createDocument(Csv, csv_payload);
            } catch (_) {}

            return {};
        } catch (err) {
            console.error('Service Error uploadPregenCreateExcel ======================', err);
            throw err;
        }
    }

    async transvidanCreateSchemaForCSV() {
        let TransvidanCreateCsvSchema = [
            {
                section_name: 'Patient Details',
                section_fields: [
                    {
                        field_name: 'First Name',
                        type: 'text',
                        min: 1,
                        max: 100,
                        mandatory: true,
                        input_info: 'Please enter First Name',
                        error_info: 'First Name is required',
                        comments: { heading: 'Rules', comment_text: 'First Name is mandatory', key_details: { model: 'transvidan', field_key: 'first_name' } },
                        prompt: 'enter first name',
                        dropdown: [],
                    },
                    {
                        field_name: 'Middle Name',
                        type: 'text',
                        min: 0,
                        max: 100,
                        mandatory: false,
                        input_info: 'Enter middle name',
                        error_info: '',
                        comments: { heading: 'Rules', comment_text: 'Optional', key_details: { model: 'transvidan', field_key: 'middle_name' } },
                        prompt: 'enter middle name',
                        dropdown: [],
                    },
                    {
                        field_name: 'Last Name',
                        type: 'text',
                        min: 1,
                        max: 100,
                        mandatory: true,
                        input_info: 'Please enter Last Name',
                        error_info: 'Last Name is required',
                        comments: { heading: 'Rules', comment_text: 'Last Name is mandatory', key_details: { model: 'transvidan', field_key: 'last_name' } },
                        prompt: 'enter last name',
                        dropdown: [],
                    },
                    {
                        field_name: 'Date of Birth',
                        type: 'date',
                        min: 0,
                        max: 0,
                        mandatory: true,
                        input_info: 'Please enter Date of Birth (YYYY-MM-DD)',
                        error_info: 'Date of Birth is required',
                        comments: { heading: 'Rules', comment_text: 'Date of Birth is mandatory', key_details: { model: 'transvidan', field_key: 'date_of_birth' } },
                        prompt: 'enter date of birth',
                        dropdown: [],
                    },
                    {
                        field_name: 'Mobile Number',
                        type: 'phone',
                        min: 10,
                        max: 10,
                        mandatory: true,
                        input_info: 'Please enter 10-digit Mobile Number',
                        error_info: 'Mobile Number should be 10 digits',
                        comments: { heading: 'Rules', comment_text: 'Mobile Number is mandatory, 10 digits', key_details: { model: 'transvidan', field_key: 'mobile_number' } },
                        prompt: 'enter mobile number',
                        dropdown: [],
                    },
                    {
                        field_name: 'Email',
                        type: 'text',
                        min: 0,
                        max: 120,
                        mandatory: false,
                        input_info: 'Enter email address',
                        error_info: '',
                        comments: { heading: 'Rules', comment_text: 'Optional', key_details: { model: 'transvidan', field_key: 'email' } },
                        prompt: 'enter email',
                        dropdown: [],
                    },
                    {
                        field_name: 'Gender',
                        type: 'text',
                        min: 1,
                        max: 50,
                        mandatory: true,
                        input_info: 'Enter gender',
                        error_info: 'Gender is required',
                        comments: { heading: 'Rules', comment_text: 'Gender is mandatory', key_details: { model: 'transvidan', field_key: 'gender' } },
                        prompt: 'enter gender',
                        dropdown: [],
                    },
                ],
            },
            {
                section_name: 'Address',
                section_fields: [
                    { field_name: 'Street No.', type: 'text', min: 1, max: 100, mandatory: true, input_info: 'Enter street number', error_info: 'Street No. is required', comments: { heading: 'Rules', comment_text: 'Mandatory', key_details: { model: 'transvidan', field_key: 'street_no' } }, prompt: 'Enter street number', dropdown: [] },
                    { field_name: 'Block', type: 'text', min: 1, max: 100, mandatory: true, input_info: 'Enter block', error_info: 'Block is required', comments: { heading: 'Rules', comment_text: 'Mandatory', key_details: { model: 'transvidan', field_key: 'block' } }, prompt: 'Enter block', dropdown: [] },
                    { field_name: 'Area', type: 'text', min: 1, max: 100, mandatory: true, input_info: 'Enter area', error_info: 'Area is required', comments: { heading: 'Rules', comment_text: 'Mandatory', key_details: { model: 'transvidan', field_key: 'area' } }, prompt: 'Enter area', dropdown: [] },
                    { field_name: 'City', type: 'text', min: 1, max: 100, mandatory: true, input_info: 'Enter city', error_info: 'City is required', comments: { heading: 'Rules', comment_text: 'Mandatory', key_details: { model: 'transvidan', field_key: 'city' } }, prompt: 'Enter city', dropdown: [] },
                    { field_name: 'State', type: 'text', min: 1, max: 100, mandatory: true, input_info: 'Enter state', error_info: 'State is required', comments: { heading: 'Rules', comment_text: 'Mandatory', key_details: { model: 'transvidan', field_key: 'state' } }, prompt: 'Enter state', dropdown: [] },
                    { field_name: 'Pincode', type: 'text', min: 1, max: 20, mandatory: true, input_info: 'Enter pincode', error_info: 'Pincode is required', comments: { heading: 'Rules', comment_text: 'Mandatory', key_details: { model: 'transvidan', field_key: 'pincode' } }, prompt: 'Enter pincode', dropdown: [] },
                ],
            },
        ];
        return { transvidan_create_schema: TransvidanCreateCsvSchema };
    }

    downloadTransvidanCreateExcel = async (query: any, body: any, error_data: any, create_error_json: any) => {
        try {
            var wb = new excel4node.Workbook();
            var styleHeading = wb.createStyle({
                alignment: { horizontal: 'center' },
                font: { size: 14, bold: true },
                border: { left: { style: 'thin', color: 'black' }, right: { style: 'thin', color: 'black' }, top: { style: 'thin', color: 'black' }, bottom: { style: 'thin', color: 'black' }, outline: false },
                fill: { type: 'pattern', patternType: 'solid', fgColor: '#99ff99' },
            });
            var styleSubHeading = wb.createStyle({
                alignment: { horizontal: 'center' },
                font: { size: 14, bold: true },
                border: { left: { style: 'thin', color: 'black' }, right: { style: 'thin', color: 'black' }, top: { style: 'thin', color: 'black' }, bottom: { style: 'thin', color: 'black' }, outline: false },
                fill: { type: 'pattern', patternType: 'solid', fgColor: '#ffff66' },
            });

            var csvScema: any = await this.transvidanCreateSchemaForCSV();
            await Promise.all([
                this.transvidanCreateTemplateSheet(wb, styleHeading, styleSubHeading, csvScema?.transvidan_create_schema, error_data),
                this.transvidanCreateErrorSheet(wb, styleHeading, create_error_json),
            ]);

            const wb_buffer = await wb.writeToBuffer();
            const wb_buffer_base64 = wb_buffer.toString('base64');
            let fileupload_data = { filetype: 'excel', module: 'Transvidan', base64_data: wb_buffer_base64, extension: '.xlsx' };
            var uploadFileResp = await this.file_upload(fileupload_data);
            return { url: uploadFileResp?.details?.data };
        } catch (err) {
            console.error('Service Error downloadTransvidanCreateExcel ======================', err);
            throw err;
        }
    }

    async transvidanCreateTemplateSheet(wb: any, styleHeading: any, styleSubHeading: any, csvScema: any, error_data: any) {
        var ws = wb.addWorksheet('Transvidan');
        var totalColumns = csvScema.map((o: any) => o.section_fields.length).reduce((sum: any, item: any) => sum + item);

        ws.cell(1, 1, 1, 1, true, true).string('Disclaimer: Please do not edit the headers i.e, from rows 1 to 3').style(styleHeading);
        ws.cell(1, 2, 1, totalColumns, true).string('Transvidan').style(styleHeading);

        let et = 0;
        for (var i = 0; i < csvScema.length; i++) {
            let item = csvScema[i];
            let st = et + 1;
            if (item.section_fields.length > 0) {
                et += item.section_fields.length;
                ws.cell(2, st, 2, et, true).string(item.section_name).style(styleSubHeading);

                for (var j = 0; j < item.section_fields.length; j++) {
                    let sitem = item.section_fields[j];
                    let popup = Array.isArray(sitem?.comments) ? sitem?.comments[0] : sitem?.comments;
                    let string_val = sitem.field_name;
                    if (sitem?.mandatory) string_val = '*' + string_val;

                    ws.cell(3, st + j, 3, st + j, true)
                        .string(string_val)
                        .style(styleSubHeading)
                        .comment((popup?.heading || '') + '\n' + (popup?.comment_text || '') + '\n' + JSON.stringify(popup?.key_details || {}));

                    switch (sitem.type) {
                        case 'text':
                            ws.addDataValidation({ type: 'textLength', allowBlank: true, prompt: sitem.input_info, errorTitle: 'Invalid Option', operator: 'greaterThanOrEqual', formulas: [sitem?.min ?? 0, sitem?.max ?? 500], error: sitem.error_info || 'Invalid', sqref: `${this.colName((st + j) - 1)}4:${this.colName((st + j) - 1)}100` });
                            break;
                        case 'phone':
                            ws.addDataValidation({ type: 'textLength', allowBlank: true, prompt: sitem.input_info, errorTitle: 'Invalid Option', operator: 'equal', formulas: [10], error: sitem.error_info || 'Invalid', sqref: `${this.colName((st + j) - 1)}4:${this.colName((st + j) - 1)}100` });
                            break;
                        case 'date':
                            ws.addDataValidation({ type: 'date', allowBlank: false, prompt: sitem.input_info, errorTitle: 'Invalid Date', error: sitem.error_info || 'Invalid', formula1: 'AND(ISDATE(' + this.colName((st + j) - 1) + '4:' + this.colName((st + j) - 1) + '100))', sqref: `${this.colName((st + j) - 1)}4:${this.colName((st + j) - 1)}100` });
                            break;
                    }
                }
            }
        }

        for (var i = 1; i <= totalColumns; i++) ws.column(i).setWidth(50);

        const redColor = '#FF0000';
        if (error_data && error_data.length > 0) {
            for (let i = 0; i < error_data.length; i++) {
                let rowData = error_data[i];
                for (let col = 1; col <= rowData.length; col++) {
                    let value = rowData[col - 1];
                    let cell = ws.cell(4 + i, col);
                    if (value === null) cell.style({ fill: { type: 'pattern', patternType: 'solid', fgColor: redColor } });
                    else if (typeof value === 'string') cell.string(value);
                    else if (typeof value === 'number') cell.number(value);
                    else if (value instanceof Date) cell.date(value);
                    else if (value?.hyperlink) cell.string(value?.hyperlink);
                    else cell.string('');
                }
            }
        }

        ws.column(4).freeze(4);
    }

    async transvidanCreateErrorSheet(wb: any, styleHeading: any, create_error_json: any) {
        if (create_error_json?.length > 0) {
            var create_errors = wb.addWorksheet('errors');
            create_errors.cell(1, 1).string('S.no').style(styleHeading);
            create_errors.cell(1, 2).string('First Name').style(styleHeading);
            create_errors.cell(1, 3).string('Error').style(styleHeading);
            create_errors.cell(1, 4).string('Path').style(styleHeading);
            for (let i = 0; i < create_error_json.length; i++) {
                let ErrorObj = create_error_json[i];
                create_errors.cell(i + 2, 1).number(i + 1);
                create_errors.cell(i + 2, 2).string(ErrorObj?.first_name || '');
                create_errors.cell(i + 2, 3).string(ErrorObj.error);
                create_errors.cell(i + 2, 4).string(ErrorObj?.path || '');
            }
        }
    }

    async uploadTransvidanCreateExcel(query: any, uploaded_link_url: string) {
        try {
            const excelHelper = new ExcelHelper();
            const excel_to_json: any = await excelHelper.readExcelFile(uploaded_link_url);
            const csvScema: any = await this.transvidanCreateSchemaForCSV();

            const allColumns: any[] = [];
            for (const section of csvScema?.transvidan_create_schema || []) {
                for (const f of section.section_fields || []) allColumns.push(f);
            }

            const rows: any[] = [];
            const error_json_data: any[] = [];
            const create_error_json_data: any[] = [];

            for (let i = 3; i < excel_to_json.length; i++) {
                let mandatory_flag = false;
                const row: any = {};

                for (let j = 0; j < allColumns.length; j++) {
                    let cellValue = j < excel_to_json[i].length ? excel_to_json[i][j] : null;
                    const keyInfo = allColumns[j]?.comments?.key_details || allColumns[j]?.comments?.[0]?.key_details;

                    if (allColumns[j]?.mandatory === true && (cellValue == null || cellValue === '')) {
                        mandatory_flag = true;
                        excel_to_json[i][j] = null;
                        create_error_json_data.push({
                            Row: i + 1,
                            first_name: (excel_to_json[i][0] != null && excel_to_json[i][0] !== '') ? String(excel_to_json[i][0]) : '',
                            error: `${allColumns[j]?.field_name} cannot be null`,
                            path: `${this.colName(j)}${i + 1}`
                        });
                    } else {
                        if (cellValue == null || cellValue === '') cellValue = '';
                        if (j < excel_to_json[i].length) excel_to_json[i][j] = cellValue;
                    }

                    if (keyInfo?.model === 'transvidan' && keyInfo?.field_key && cellValue != null && cellValue !== '' && cellValue !== undefined) {
                        row[keyInfo.field_key] = cellValue;
                    }
                }

                if (mandatory_flag) {
                    error_json_data.push(excel_to_json[i]);
                } else {
                    rows.push(row);
                }
            }

            const extractEmail = (email: any): string => {
                if (!email) return '';
                if (typeof email === 'object' && email.text) return email.text;
                return String(email);
            };
            const formatDate = (date: any): Date | null => {
                if (!date) return null;
                if (date instanceof Date) return date;
                const parsed = new Date(date);
                return isNaN(parsed.getTime()) ? null : parsed;
            };
            const calculateAge = (date: any): number | null => {
                if (!date) return null;
                const birthDate = date instanceof Date ? date : new Date(date);
                if (isNaN(birthDate.getTime())) return null;
                const today = new Date();
                let age = today.getFullYear() - birthDate.getFullYear();
                const monthDiff = today.getMonth() - birthDate.getMonth();
                if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) age--;
                return age;
            };

            let successCount = 0;
            for (let i = 0; i < rows.length; i++) {
                try {
                    const row = rows[i];
                    const emailForCheck = extractEmail(row.email);
                    const mobileForCheck = String(row.mobile_number || '').trim();

                    const orConditions: any[] = [];
                    if (emailForCheck && String(emailForCheck).trim() !== '') orConditions.push({ email: emailForCheck });
                    if (mobileForCheck && String(mobileForCheck).trim() !== '') orConditions.push({ mobile_number: mobileForCheck });

                    if (orConditions.length > 0) {
                        const existing = await getOne(Transvidan, { $or: orConditions });
                        if (existing) {
                            create_error_json_data.push({ Row: 4 + i, first_name: row.first_name || '', error: 'User Already Exists (email or mobile)' });
                            continue;
                        }
                    }

                    const dob = formatDate(row.date_of_birth);
                    const payload: any = {
                        first_name: row.first_name || '',
                        middle_name: row.middle_name || '',
                        last_name: row.last_name || '',
                        date_of_birth: dob,
                        age: calculateAge(dob),
                        mobile_number: mobileForCheck,
                        email: emailForCheck || '',
                        gender: row.gender || '',
                        address: {
                            street_no: row.street_no || '',
                            block: row.block || '',
                            area: row.area || '',
                            city: row.city || '',
                            state: row.state || '',
                            pincode: row.pincode || '',
                        },
                        created_by_id: query?.created_by_id || 1,
                        source: 'portal',
                        status: 'patient-enrollment',
                        createdAt: new Date(),
                    };

                    if (!payload.transvidan_unique_id) {
                        console.log(" generating payload.transvidan_unique_id");
                        const now = new Date();
                        const year = now.getFullYear();
                        const month = String(now.getMonth() + 1).padStart(2, '0');
                        const prefix = `T-${year}-${month}-`;
                        const escapedPrefix = prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                        const allRecords = await Transvidan.find(
                            {
                                transvidan_unique_id: {
                                    $regex: `^${escapedPrefix}\\d+$`,
                                    $options: ''
                                }
                            },
                            { transvidan_unique_id: 1 }
                        ).lean();

                        let maxSeq = 0;
                        for (const record of allRecords || []) {
                            if (record.transvidan_unique_id && typeof record.transvidan_unique_id === 'string') {
                                const seqStr = record.transvidan_unique_id.split('-').pop();
                                if (seqStr && /^\d+$/.test(seqStr)) {
                                    const seqNum = parseInt(seqStr, 10);
                                    if (!isNaN(seqNum) && seqNum > maxSeq) maxSeq = seqNum;
                                }
                            }
                        }
                        
                        const nextSeqNum = maxSeq + 1;
                        const nextSeq = nextSeqNum < 1000 ? String(nextSeqNum).padStart(3, '0') : String(nextSeqNum);
                        payload.transvidan_unique_id = `${prefix}${nextSeq}`;
                    }
                    console.log("transvidan unique id ", payload.transvidan_unique_id);

                    await createDocument(Transvidan, payload);
                    successCount++;
                } catch (err) {
                    create_error_json_data.push({ Row: 4 + i, first_name: rows[i]?.first_name || '', error: String(err) });
                }
            }

            try {
                const totalRows = Math.max(0, (excel_to_json?.length || 0) - 3);
                const csv_payload: any = {
                    uploaded_file: uploaded_link_url,
                    succes_count: successCount,
                    failure_count: totalRows - successCount,
                    total: totalRows,
                    module_name: 'Transvidhan Upload',
                    created_by_id: query?.created_by_id,
                    company_id: 1,
                };

                if (create_error_json_data.length > 0) {
                    const error_rows = error_json_data.length ? error_json_data : [];
                    const resp_url = await this.downloadTransvidanCreateExcel({}, {}, error_rows, create_error_json_data);
                    csv_payload['error_log_file'] = resp_url?.url;
                }

                await createDocument(Csv, csv_payload);
            } catch (_) { }

            return {};
        } catch (err) {
            console.error('Service Error uploadTransvidanCreateExcel ======================', err);
            throw err;
        }
    }

    async mesenCollectionCreateSchemaForCSV() {
        const MesenCreateSchema = [
            {
                section_name: 'Patient Demographics',
                section_fields: [
                    {
                        field_name: 'Patient Name',
                        type: 'text',
                        min: 1,
                        max: 150,
                        mandatory: true,
                        input_info: 'Enter patient name',
                        error_info: 'Patient Name is required',
                        comments: { heading: 'Rules', comment_text: 'Mandatory', key_details: { model: 'mesen_collection', field_key: 'patient_name' } },
                        prompt: 'Enter patient name',
                        dropdown: [],
                    },
                    {
                        field_name: 'Attender Name',
                        type: 'text',
                        min: 1,
                        max: 150,
                        mandatory: true,
                        input_info: 'Enter attender name',
                        error_info: 'Attender Name is required',
                        comments: { heading: 'Rules', comment_text: 'Mandatory', key_details: { model: 'mesen_collection', field_key: 'attender_name' } },
                        prompt: 'Enter attender name',
                        dropdown: [],
                    },
                    {
                        field_name: 'Age',
                        type: 'text',
                        min: 1,
                        max: 20,
                        mandatory: true,
                        input_info: 'Enter age',
                        error_info: 'Age is required',
                        comments: { heading: 'Rules', comment_text: 'Mandatory', key_details: { model: 'mesen_collection', field_key: 'age' } },
                        prompt: 'Enter age',
                        dropdown: [],
                    },
                    {
                        field_name: 'Gender',
                        type: 'text',
                        min: 1,
                        max: 50,
                        mandatory: true,
                        input_info: 'Enter gender',
                        error_info: 'Gender is required',
                        comments: { heading: 'Rules', comment_text: 'Mandatory', key_details: { model: 'mesen_collection', field_key: 'gender' } },
                        prompt: 'Enter gender',
                        dropdown: [],
                    },
                    {
                        field_name: 'Contact Number',
                        type: 'phone',
                        min: 10,
                        max: 10,
                        mandatory: true,
                        input_info: 'Enter 10-digit contact number',
                        error_info: 'Contact Number should be 10 digits',
                        comments: { heading: 'Rules', comment_text: 'Mandatory (10 digits)', key_details: { model: 'mesen_collection', field_key: 'contact_number' } },
                        prompt: 'Enter contact number',
                        dropdown: [],
                    },
                ],
            },
            {
                section_name: 'Address (Optional)',
                section_fields: [
                    { field_name: 'Street No.', type: 'text', min: 0, max: 100, mandatory: false, input_info: 'Enter street number', error_info: '', comments: { heading: 'Rules', comment_text: 'Optional', key_details: { model: 'mesen_collection', field_key: 'street_no' } }, prompt: 'Enter street number', dropdown: [] },
                    { field_name: 'Block', type: 'text', min: 0, max: 100, mandatory: false, input_info: 'Enter block', error_info: '', comments: { heading: 'Rules', comment_text: 'Optional', key_details: { model: 'mesen_collection', field_key: 'block' } }, prompt: 'Enter block', dropdown: [] },
                    { field_name: 'Area', type: 'text', min: 0, max: 100, mandatory: false, input_info: 'Enter area', error_info: '', comments: { heading: 'Rules', comment_text: 'Optional', key_details: { model: 'mesen_collection', field_key: 'area' } }, prompt: 'Enter area', dropdown: [] },
                    { field_name: 'City', type: 'text', min: 0, max: 100, mandatory: false, input_info: 'Enter city', error_info: '', comments: { heading: 'Rules', comment_text: 'Optional', key_details: { model: 'mesen_collection', field_key: 'city' } }, prompt: 'Enter city', dropdown: [] },
                    { field_name: 'State', type: 'text', min: 0, max: 100, mandatory: false, input_info: 'Enter state', error_info: '', comments: { heading: 'Rules', comment_text: 'Optional', key_details: { model: 'mesen_collection', field_key: 'state' } }, prompt: 'Enter state', dropdown: [] },
                    { field_name: 'Pincode', type: 'text', min: 0, max: 20, mandatory: false, input_info: 'Enter pincode', error_info: '', comments: { heading: 'Rules', comment_text: 'Optional', key_details: { model: 'mesen_collection', field_key: 'pincode' } }, prompt: 'Enter pincode', dropdown: [] },
                ],
            },
        ];

        return { mesen_collection_create_schema: MesenCreateSchema };
    }

    downloadMesenCollectionCreateExcel = async (query: any, body: any, error_data: any, create_error_json: any) => {
        try {
            var wb = new excel4node.Workbook();
            var styleHeading = wb.createStyle({
                alignment: { horizontal: 'center' },
                font: { size: 14, bold: true },
                border: { left: { style: 'thin', color: 'black' }, right: { style: 'thin', color: 'black' }, top: { style: 'thin', color: 'black' }, bottom: { style: 'thin', color: 'black' }, outline: false },
                fill: { type: 'pattern', patternType: 'solid', fgColor: '#99ff99' },
            });
            var styleSubHeading = wb.createStyle({
                alignment: { horizontal: 'center' },
                font: { size: 14, bold: true },
                border: { left: { style: 'thin', color: 'black' }, right: { style: 'thin', color: 'black' }, top: { style: 'thin', color: 'black' }, bottom: { style: 'thin', color: 'black' }, outline: false },
                fill: { type: 'pattern', patternType: 'solid', fgColor: '#ffff66' },
            });

            var csvScema: any = await this.mesenCollectionCreateSchemaForCSV();
            await Promise.all([
                this.mesenCollectionCreateTemplateSheet(wb, styleHeading, styleSubHeading, csvScema?.mesen_collection_create_schema, error_data),
                this.mesenCollectionCreateErrorSheet(wb, styleHeading, create_error_json),
            ]);

            const wb_buffer = await wb.writeToBuffer();
            const wb_buffer_base64 = wb_buffer.toString('base64');
            let fileupload_data = { filetype: 'excel', module: 'Mesen Collection', base64_data: wb_buffer_base64, extension: '.xlsx' };
            var uploadFileResp = await this.file_upload(fileupload_data);
            return { url: uploadFileResp?.details?.data };
        } catch (err) {
            console.error('Service Error downloadMesenCollectionCreateExcel ======================', err);
            throw err;
        }
    }

    async mesenCollectionCreateTemplateSheet(wb: any, styleHeading: any, styleSubHeading: any, csvScema: any, error_data: any) {
        var ws = wb.addWorksheet('Mesen Collection');
        var totalColumns = csvScema.map((o: any) => o.section_fields.length).reduce((sum: any, item: any) => sum + item);

        ws.cell(1, 1, 1, 1, true, true).string('Disclaimer: Please do not edit the headers i.e, from rows 1 to 3').style(styleHeading);
        ws.cell(1, 2, 1, totalColumns, true).string('Mesen Collection').style(styleHeading);

        let et = 0;
        for (var i = 0; i < csvScema.length; i++) {
            let item = csvScema[i];
            let st = et + 1;
            if (item.section_fields.length > 0) {
                et += item.section_fields.length;
                ws.cell(2, st, 2, et, true).string(item.section_name).style(styleSubHeading);

                for (var j = 0; j < item.section_fields.length; j++) {
                    let sitem = item.section_fields[j];
                    let popup = Array.isArray(sitem?.comments) ? sitem?.comments[0] : sitem?.comments;
                    let string_val = sitem.field_name;
                    if (sitem?.mandatory) string_val = '*' + string_val;

                    ws.cell(3, st + j, 3, st + j, true)
                        .string(string_val)
                        .style(styleSubHeading)
                        .comment((popup?.heading || '') + '\n' + (popup?.comment_text || '') + '\n' + JSON.stringify(popup?.key_details || {}));

                    switch (sitem.type) {
                        case 'text':
                            ws.addDataValidation({ type: 'textLength', allowBlank: true, prompt: sitem.input_info, errorTitle: 'Invalid Option', operator: 'greaterThanOrEqual', formulas: [sitem?.min ?? 0, sitem?.max ?? 500], error: sitem.error_info || 'Invalid', sqref: `${this.colName((st + j) - 1)}4:${this.colName((st + j) - 1)}100` });
                            break;
                        case 'phone':
                            ws.addDataValidation({ type: 'textLength', allowBlank: true, prompt: sitem.input_info, errorTitle: 'Invalid Option', operator: 'equal', formulas: [10], error: sitem.error_info || 'Invalid', sqref: `${this.colName((st + j) - 1)}4:${this.colName((st + j) - 1)}100` });
                            break;
                    }
                }
            }
        }

        for (var i = 1; i <= totalColumns; i++) ws.column(i).setWidth(50);

        const redColor = '#FF0000';
        if (error_data && error_data.length > 0) {
            for (let i = 0; i < error_data.length; i++) {
                let rowData = error_data[i];
                for (let col = 1; col <= rowData.length; col++) {
                    let value = rowData[col - 1];
                    let cell = ws.cell(4 + i, col);
                    if (value === null) cell.style({ fill: { type: 'pattern', patternType: 'solid', fgColor: redColor } });
                    else if (typeof value === 'string') cell.string(value);
                    else if (typeof value === 'number') cell.number(value);
                    else if (value?.hyperlink) cell.string(value?.hyperlink);
                    else cell.string('');
                }
            }
        }

        ws.column(4).freeze(4);
    }

    async mesenCollectionCreateErrorSheet(wb: any, styleHeading: any, create_error_json: any) {
        if (create_error_json?.length > 0) {
            var create_errors = wb.addWorksheet('errors');
            create_errors.cell(1, 1).string('S.no').style(styleHeading);
            create_errors.cell(1, 2).string('Patient Name').style(styleHeading);
            create_errors.cell(1, 3).string('Error').style(styleHeading);
            create_errors.cell(1, 4).string('Path').style(styleHeading);
            for (let i = 0; i < create_error_json.length; i++) {
                let ErrorObj = create_error_json[i];
                create_errors.cell(i + 2, 1).number(i + 1);
                create_errors.cell(i + 2, 2).string(ErrorObj?.patient_name || '');
                create_errors.cell(i + 2, 3).string(ErrorObj.error);
                create_errors.cell(i + 2, 4).string(ErrorObj?.path || '');
            }
        }
    }

    async uploadMesenCollectionCreateExcel(query: any, uploaded_link_url: string) {
        try {
            const excelHelper = new ExcelHelper();
            const excel_to_json: any = await excelHelper.readExcelFile(uploaded_link_url);
            const csvScema: any = await this.mesenCollectionCreateSchemaForCSV();

            const allColumns: any[] = [];
            for (const section of csvScema?.mesen_collection_create_schema || []) {
                for (const f of section.section_fields || []) allColumns.push(f);
            }

            const rows: any[] = [];
            const error_json_data: any[] = [];
            const create_error_json_data: any[] = [];

            for (let i = 3; i < excel_to_json.length; i++) {
                let mandatory_flag = false;
                const row: any = {};

                for (let j = 0; j < allColumns.length; j++) {
                    let cellValue = j < excel_to_json[i].length ? excel_to_json[i][j] : null;
                    const keyInfo = allColumns[j]?.comments?.key_details || allColumns[j]?.comments?.[0]?.key_details;

                    if (allColumns[j]?.mandatory === true && (cellValue == null || cellValue === '')) {
                        mandatory_flag = true;
                        excel_to_json[i][j] = null;
                        create_error_json_data.push({
                            Row: i + 1,
                            patient_name: (excel_to_json[i][0] != null && excel_to_json[i][0] !== '') ? String(excel_to_json[i][0]) : '',
                            error: `${allColumns[j]?.field_name} cannot be null`,
                            path: `${this.colName(j)}${i + 1}`
                        });
                    } else {
                        if (cellValue == null || cellValue === '') cellValue = '';
                        if (j < excel_to_json[i].length) excel_to_json[i][j] = cellValue;
                    }

                    if (keyInfo?.model === 'mesen_collection' && keyInfo?.field_key && cellValue != null && cellValue !== '' && cellValue !== undefined) {
                        row[keyInfo.field_key] = cellValue;
                    }
                }

                if (mandatory_flag) {
                    error_json_data.push(excel_to_json[i]);
                } else {
                    rows.push(row);
                }
            }

            let successCount = 0;
            for (let i = 0; i < rows.length; i++) {
                try {
                    const row = rows[i];
                    const payload: any = {
                        patient_name: row.patient_name || '',
                        attender_name: row.attender_name || '',
                        age: row.age || '',
                        gender: row.gender || '',
                        contact_number: String(row.contact_number || '').trim(),
                        created_by_id: query?.created_by_id || 1,
                    };

                    if (row.street_no || row.block || row.area || row.city || row.state || row.pincode) {
                        payload.address = {
                            street_no: row.street_no || '',
                            block: row.block || '',
                            area: row.area || '',
                            city: row.city || '',
                            state: row.state || '',
                            pincode: row.pincode || '',
                        };
                    }

                    await createDocument(MesenCollection, payload);
                    successCount++;
                } catch (err) {
                    create_error_json_data.push({ Row: 4 + i, patient_name: rows[i]?.patient_name || '', error: String(err), path: '' });
                }
            }

            try {
                const totalRows = Math.max(0, (excel_to_json?.length || 0) - 3);
                const csv_payload: any = {
                    uploaded_file: uploaded_link_url,
                    succes_count: successCount,
                    failure_count: totalRows - successCount,
                    total: totalRows,
                    module_name: 'Mesen Upload',
                    created_by_id: query?.created_by_id,
                    company_id: 1,
                };

                if (create_error_json_data.length > 0) {
                    const error_rows = error_json_data.length ? error_json_data : [];
                    const resp_url = await this.downloadMesenCollectionCreateExcel({}, {}, error_rows, create_error_json_data);
                    csv_payload['error_log_file'] = resp_url?.url;
                }

                await createDocument(Csv, csv_payload);
            } catch (_) { }

            return {};
        } catch (err) {
            console.error('Service Error uploadMesenCollectionCreateExcel ======================', err);
            throw err;
        }
    }

    async hospitalSchemaForCSV() {

        let HospitalCsvSchema = [
            {
                section_name: 'Hospital Information',
                section_fields: [
                    {
                        field_name: 'Hospital Name',
                        type: 'text',
                        min: 2,
                        max: 150,
                        mandatory: true,
                        input_info: 'Please enter the Hospital Name',
                        error_info: 'Hospital Name should contain atleast 2 characters',
                        comments: {
                            heading: 'Rules',
                            comment_text: 'Hospital Name should contain atleast 2 characters',
                            key_details: { model: 'hospital', field_key: 'hospital_name' },
                        },
                        prompt: 'enter the hospital name',
                        dropdown: [],
                    },
                    {
                        field_name: 'Hospital Address',
                        type: 'text',
                        min: 5,
                        max: 500,
                        mandatory: true,
                        input_info: 'Please enter the Hospital Address',
                        error_info: 'Hospital Address should not exceed 500 characters',
                        comments: {
                            heading: 'Rules',
                            comment_text: 'Hospital Address should not exceed 500 characters',
                            key_details: { model: 'hospital', field_key: 'hospital_address' },
                        },
                        prompt: 'enter the hospital address',
                        dropdown: [],
                    },
                    {
                        field_name: 'Departments',
                        type: 'text',
                        min: 2,
                        max: 500,
                        mandatory: true,
                        input_info: 'Please enter the Departments (e.g., Cardiology, Neurology, Orthopedics)',
                        error_info: 'Departments should contain atleast 2 characters',
                        comments: {
                            heading: 'Rules',
                            comment_text: 'Departments should contain atleast 2 characters (e.g., Cardiology, Neurology, Orthopedics)',
                            key_details: { model: 'hospital', field_key: 'departments' },
                        },
                        prompt: 'enter the departments',
                        dropdown: [],
                    },
                    {
                        field_name: 'Hospital Email',
                        type: 'text',
                        min: 5,
                        max: 120,
                        mandatory: true,
                        input_info: 'Please enter the Hospital Email',
                        error_info: 'Hospital Email should be a valid email address',
                        comments: {
                            heading: 'Rules',
                            comment_text: 'Hospital Email should be a valid email address',
                            key_details: { model: 'hospital', field_key: 'hospital_email' },
                        },
                        prompt: 'enter the hospital email',
                        dropdown: [],
                    }
                ]
            },
            {
                section_name: 'Hospital Contact Numbers',
                section_fields: [
                    {
                        field_name: 'Primary Phone',
                        type: 'phone',
                        min: 10,
                        max: 10,
                        mandatory: true,
                        input_info: 'Please enter the Primary Phone (10-digit number)',
                        error_info: 'Primary Phone should be 10 digits',
                        comments: {
                            heading: 'Rules',
                            comment_text: 'Primary Phone should be 10 digits',
                            key_details: { model: 'hospital', field_key: 'hospital_primary_phone' },
                        },
                        prompt: 'enter the primary phone',
                        dropdown: [],
                    },
                    {
                        field_name: 'Alternate Phone',
                        type: 'phone',
                        min: 10,
                        max: 10,
                        mandatory: false,
                        input_info: 'Please enter the Alternate Phone (10-digit number)',
                        error_info: 'Alternate Phone should be 10 digits',
                        comments: {
                            heading: 'Rules',
                            comment_text: 'Alternate Phone should be 10 digits',
                            key_details: { model: 'hospital', field_key: 'hospital_alternate_phone' },
                        },
                        prompt: 'enter the alternate phone',
                        dropdown: [],
                    }
                ]
            },
            {
                section_name: 'Doctor Information',
                section_fields: [
                    {
                        field_name: 'Doctor Name',
                        type: 'text',
                        min: 2,
                        max: 100,
                        mandatory: true,
                        input_info: 'Please enter the Doctor Name (Dr. Full Name)',
                        error_info: 'Doctor Name should contain atleast 2 characters',
                        comments: {
                            heading: 'Rules',
                            comment_text: 'Doctor Name should contain atleast 2 characters',
                            key_details: { model: 'hospital', field_key: 'doctor_name' },
                        },
                        prompt: 'enter the doctor name',
                        dropdown: [],
                    },
                    {
                        field_name: 'Doctor Email',
                        type: 'text',
                        min: 5,
                        max: 100,
                        mandatory: true,
                        input_info: 'Please enter the Doctor Email',
                        error_info: 'Doctor Email should be a valid email address',
                        comments: {
                            heading: 'Rules',
                            comment_text: 'Doctor Email should be a valid email address',
                            key_details: { model: 'hospital', field_key: 'doctor_email' },
                        },
                        prompt: 'enter the doctor email',
                        dropdown: [],
                    },
                    {
                        field_name: 'Doctor Primary Phone',
                        type: 'phone',
                        min: 10,
                        max: 10,
                        mandatory: true,
                        input_info: 'Please enter the Doctor Primary Phone (10-digit number)',
                        error_info: 'Doctor Primary Phone should be 10 digits',
                        comments: {
                            heading: 'Rules',
                            comment_text: 'Doctor Primary Phone should be 10 digits',
                            key_details: { model: 'hospital', field_key: 'doctor_primary_phone' },
                        },
                        prompt: 'enter the doctor primary phone',
                        dropdown: [],
                    },
                    {
                        field_name: 'Doctor Alternate Phone',
                        type: 'phone',
                        min: 10,
                        max: 10,
                        mandatory: false,
                        input_info: 'Please enter the Doctor Alternate Phone (10-digit number)',
                        error_info: 'Doctor Alternate Phone should be 10 digits',
                        comments: {
                            heading: 'Rules',
                            comment_text: 'Doctor Alternate Phone should be 10 digits',
                            key_details: { model: 'hospital', field_key: 'doctor_alternate_phone' },
                        },
                        prompt: 'enter the doctor alternate phone',
                        dropdown: [],
                    }
                ]
            }
        ];

        let response = {
            hospital_schema: HospitalCsvSchema
        }

        return response;

    }

    async uploadHospitalExcel(query: any, uploaded_link_url: any) {
        try {
            // const { body, params, headers } = req;
            // let decoded = await jwtInstance.verify(headers.authorization.split(" ")[1]);
            // console.log("qqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq", query);

            let uploaded_link = uploaded_link_url
            // console.log("uploaded_link", uploaded_link);
            const excelHelper = new ExcelHelper();
            var excel_to_json: any = await excelHelper.readExcelFile(uploaded_link);

            var csvScema: any = await this.hospitalSchemaForCSV();
            // console.log("ssssssssssssss", csvScema);

            var allHospitalColumnsFromcsvSchema: any[] = [];

            // Iterate over course_schema
            for (var a = 0; a < csvScema?.hospital_schema.length; a++) {
                for (var j = 0; j < csvScema?.hospital_schema[a].section_fields.length; j++) {

                    allHospitalColumnsFromcsvSchema.push(
                        csvScema?.hospital_schema[a].section_fields[j]
                    );
                }
            }



            // console.log("allHospitalColumnsFromcsvSchema",allHospitalColumnsFromcsvSchema);
            var hospitalModels = [];
            var errors = [];
            var success = [];
            let error_json_data = []
            let create_error_json_data = []

            let success_records = []

            console.log("excel_to_json length--------", excel_to_json.length);

            // console.log("excel_to_json ----------", JSON.stringify(excel_to_json))
            for (var i = 3; i < excel_to_json.length; i++) {
                //   console.log("111111111111111111111111111111111111111111",i);
                // console.log("excel_to_json[i]", excel_to_json[i]);

                let mandatory_flag = false
                var hospital_row: any = {}
                // Iterate through all expected columns from schema, not just the Excel row length
                for (var j = 0; j < allHospitalColumnsFromcsvSchema.length; j++) {
                    // Get the cell value, defaulting to null/undefined if the Excel row is shorter
                    var cellValue = j < excel_to_json[i].length ? excel_to_json[i][j] : null;
                    // console.log("excel_to_json[i][j]", cellValue);
                    var keyInfo = allHospitalColumnsFromcsvSchema[j]?.comments?.key_details || allHospitalColumnsFromcsvSchema[j]?.comments[0]?.key_details;
                    // console.log("---------2",allHospitalColumnsFromcsvSchema[j]?.field_name,allHospitalColumnsFromcsvSchema[j]?.mandatory)
                    if (allHospitalColumnsFromcsvSchema[j]?.mandatory == true && (cellValue == undefined || cellValue == null || cellValue == "")) {
                        // console.log("errrrrrrrrrrrr", allHospitalColumnsFromcsvSchema[j]?.field_name, cellValue);
                        mandatory_flag = true
                        // Mark this specific cell as null in the row so template can highlight it in red
                        excel_to_json[i][j] = null;
                        errors.push({ Row: i - 3, error: `${allHospitalColumnsFromcsvSchema[j]?.field_name} cannot be null` })
                        create_error_json_data.push({
                            Row: i - 3,
                            hospital_name: excel_to_json[i][0] || '',
                            error: `${allHospitalColumnsFromcsvSchema[j]?.field_name} cannot be null`,
                            path: `${this.colName(j)}${i + 1}`
                        })

                    } else {
                        if (cellValue == undefined || cellValue == null || cellValue == "") {
                            cellValue = ""
                        }
                        // Update the Excel row array if needed for consistency
                        if (j < excel_to_json[i].length) {
                            excel_to_json[i][j] = cellValue;
                        }
                    }
                    switch (keyInfo?.model) {
                        case "hospital": {
                            if (keyInfo?.field_key && cellValue != null && cellValue !== "" && cellValue !== undefined) {
                                hospital_row[keyInfo?.field_key] = cellValue;
                            }
                            break;
                        }
                    }
                }
                // console.log("hospital_row", hospital_row, mandatory_flag);

                if (mandatory_flag == false) {
                    hospitalModels.push(hospital_row);
                }

                if (mandatory_flag) {
                    error_json_data.push(excel_to_json[i])
                    console.log("skipped that record...")
                    continue
                } else {
                    success_records.push(excel_to_json[i])
                }

            }
            let error_count = error_json_data.length;
            console.log("hospitalModels", hospitalModels);

            // Helper function to extract email from object or string
            const extractEmail = (email: any): string => {
                if (!email) return '';
                if (typeof email === 'object' && email.text) {
                    return email.text;
                }
                return String(email);
            };

            for (var i = 0; i < hospitalModels.length; i++) {
                try {
                    var hospitalData = hospitalModels[i];

                    // First, check if hospital already exists (by hospital_email or hospital_primary_phone)
                    const emailForCheck = extractEmail(hospitalData.hospital_email);
                    const phoneForCheck = String(hospitalData.hospital_primary_phone || '');
                    const existingHospitalQuery = {
                        $or: [
                            { hospital_email: emailForCheck },
                            { hospital_primary_phone: phoneForCheck }
                        ]
                    };
                    const existingHospital = await getOne(Hospital, existingHospitalQuery);
                    if (existingHospital) {
                        errors.push({ Row: i, error: 'Hospital Already Exists' });
                        create_error_json_data.push({
                            Row: i,
                            hospital_name: hospitalData.hospital_name || '',
                            error: 'Hospital Already Exists'
                        });
                        error_count += 1
                        continue;
                    }

                    // Transform flat structure to Hospital model structure
                    var transformedData: any = {
                        hospital_name: hospitalData.hospital_name || '',
                        hospital_address: hospitalData.hospital_address || '',
                        departments: hospitalData.departments || '',
                        hospital_email: extractEmail(hospitalData.hospital_email),
                        hospital_primary_phone: String(hospitalData.hospital_primary_phone || ''),
                        doctor_name: hospitalData.doctor_name || '',
                        doctor_email: extractEmail(hospitalData.doctor_email),
                        doctor_primary_phone: String(hospitalData.doctor_primary_phone || ''),
                        created_by_id: query?.created_by_id || 1,
                        is_active: true
                    };

                    // Add optional fields if present
                    if (hospitalData.hospital_alternate_phone) {
                        transformedData.hospital_alternate_phone = String(hospitalData.hospital_alternate_phone);
                    }

                    if (hospitalData.doctor_alternate_phone) {
                        transformedData.doctor_alternate_phone = String(hospitalData.doctor_alternate_phone);
                    }

                    // Finally, create the Hospital document
                    await createDocument(Hospital, transformedData);

                    console.log('created hospital from upload ----------', transformedData.hospital_name);
                    success.push(i);
                } catch (err) {
                    errors.push({ Row: i, error: err });
                    create_error_json_data.push({
                        Row: i,
                        hospital_name: hospitalModels[i]?.hospital_name || '',
                        error: String(err)
                    });
                    error_count += 1;
                    console.log("--------error in error log-------", err)
                    continue;
                }
            }



            console.log("error_json_data", JSON.stringify(error_json_data));
            console.log("create_error_json_data", JSON.stringify(create_error_json_data));



            try {
                // var select = { id: true };
                var csv_payload: any = {
                    uploaded_file: uploaded_link,
                    succes_count: success.length,
                    failure_count: error_count,
                    total: excel_to_json?.length - 3,
                    module_name: 'Hospital Upload',
                    created_by_id: query?.created_by_id,
                    company_id: 1,
                };




                if (error_json_data.length > 0) {
                    let resp_url = await this.downloadHospitalExcel({}, {}, error_json_data, create_error_json_data)
                    console.log('url=============>', resp_url?.url);
                    csv_payload['error_log_file'] = resp_url?.url;
                } else {
                    console.log('no errossss------------');
                }
                console.log("csv_payload=============>", csv_payload);
                await createDocument(Csv, csv_payload);



                // this.csvRepo.create(DBNAMES.DATABASE_URL, GlobalEnv.DATABASE_URL, select, payload);
            } catch (err) { }


            return {}

        } catch (err) {
            console.error("Service Error ======================", err)
            throw err;
        }
    }

    async downloadPayoutCsv(
        query: any,
        decoded: any,
        decoded_role: any
    ) {
        try {
            let filterQuery: any = {
                payment_status: 'PAID'
            };
            let and_conditions: any[] = [];

            if (!(typeof query?.payment_transaction_id === 'undefined')) {
                filterQuery.payment_transaction_id = query?.payment_transaction_id;
            }

            if (decoded_role !== 'ADMIN' && decoded_role !== 'MASTER' && decoded_role !== 'ACCOUNTS') {
                filterQuery.created_by_id = decoded.ID;
            }

            if (!(typeof query?.category === 'undefined')) {
                filterQuery.category = query?.category;
            }

            let date_filter: any = {};
            if (!(typeof query?.from_date === 'undefined' || query?.from_date === "")) {
                const fromDate = new Date(query?.from_date);
                fromDate.setHours(0, 0, 0, 0);
                date_filter["$gte"] = fromDate;
            }

            if (!(typeof query?.to_date === 'undefined' || query?.to_date === "")) {
                const toDate = new Date(query?.to_date);
                toDate.setHours(23, 59, 59, 999);
                date_filter["$lte"] = toDate;
            }

            if (!(typeof date_filter["$gte"] === 'undefined')) {
                and_conditions.push({ createdAt: date_filter });
            } else if (!(typeof date_filter["$lte"] === 'undefined')) {
                and_conditions.push({ createdAt: date_filter });
            }

            const sort: any = { createdAt: -1 };

            if (and_conditions.length > 0) {
                filterQuery = { ...filterQuery, "$and": and_conditions };
            }

            const payouts: any[] = await Payout.find(filterQuery).sort(sort).lean();

           

            for (let i = 0; i < payouts.length; i++) {
                const payout = payouts[i];

                if (payout?.created_by_id && payout?.category === 'SCELLCARE') {
                    const lead: any = await getOne(ScellcareLead, { id: payout?.created_by_id });
                    if (lead && payouts[i]) {
                        payouts[i].created_by_name = lead.mother_name;
                        payouts[i].client_unique_id = lead.client_unique_id;
                    }
                } else if (payout?.created_by_id && payout?.category === 'PREGEN') {
                    const pregen: any = await getOne(Pregen, { id: payout?.created_by_id });
                    if (pregen && payouts[i]) {
                        payouts[i].created_by_name = pregen.first_name + ' ' + (pregen.last_name || '');
                        payouts[i].client_unique_id = pregen.client_unique_id;
                    }
                } else if (payout?.created_by_id && payout?.category === 'TRANSVIDHAN') {
                    const user: any = await getOne(User, { id: payout?.created_by_id });
                    if (user && payouts[i]) {
                        payouts[i].created_by_name = user.first_name + ' ' + (user.last_name || '');
                    }
                }
            }

            let listPayload: any[] = payouts;



            if (!Array.isArray(listPayload) || listPayload.length === 0) {
                return { url: "" };
            }

            const csvData = listPayload.map((row: any) => {
                // const isGrouped = typeof row.total_amount === "number" && typeof row.payout_count === "number";
                const latestDate = row._latestCreatedAt || row.createdAt;

                return {
                    "Client Name": row.created_by_name ?? "",
                    "Client Unique ID": row.client_unique_id ?? "",
                    "Category": row.category ?? "",
                    "Total Amount": row.amount/100,
                    // "Payout Count": isGrouped ? row.payout_count : 1,
                    "Payout Date": latestDate ? new Date(latestDate).toISOString() : ""
                };
            });

            const csvHeader = Object.keys(csvData[0]).join(",") + "\n";
            const csvRows = csvData.map((obj: any) => Object.values(obj).join(","));
            const csvString = csvHeader + csvRows.join("\n");

            const buffer = Buffer.from(csvString, "utf-8");
            const wb_buffer_base64 = buffer.toString("base64");

            const fileupload_data = {
                filetype: "csv",
                module: "Payout",
                base64_data: wb_buffer_base64,
                extension: ".csv"
            };

            const uploadFileResp = await this.file_upload(fileupload_data);
            const response = { url: uploadFileResp?.details?.data || "" };
            return response;
        } catch (err) {
            console.error("Service Error ======================", err);
            throw err;
        }
    }

    async downloadScellcareCsv(
        query: any,
        decoded: any,
        decoded_role: any
    ) {
        try {
            let filterQuery: any = {};
            let and_conditions: any[] = [];

            if (!(typeof query?.is_active === 'undefined')) {
                filterQuery.is_active = query?.is_active;
            }

            if (decoded.role === 'SCELLCARE_LEAD') {
                and_conditions.push({ id: decoded.ID });
            }

            if (decoded_role === 'SALES_EXECUTIVE') {
                const user: any = await getOne(User, { id: decoded.ID });
                const userRecord = Array.isArray(user) ? user[0] : user;
                const userRoleCode = userRecord?.role?.code;
                if (userRoleCode !== 'SALES_EXECUTIVE') {
                    and_conditions.push({
                        $or: [
                            { "assigned_sales_executive": decoded.ID },
                            { "created_by_id": decoded.ID }
                        ]
                    });
                }
            }

            if(decoded_role == "COUNSELLOR" || decoded_role == "CHANNEL_PARTNER"){
                and_conditions.push({
                    $or: [
                        { "created_by_id": decoded.ID }
                    ]
                })
            }

            if (decoded_role === 'SCELLCARE_TECHNICAL') {
                and_conditions.push({
                    status: {
                        $in: ["Sample Collection", "Technical Processing", "Generated PDF"]
                    }
                });
            }

            if (decoded_role === 'TERRITORY_MANAGER') {
                const territoryManager: any = await getOne(TerritoryManager, { id: decoded.ID });
                const tmRecord = Array.isArray(territoryManager) ? territoryManager[0] : territoryManager;
                
                if (tmRecord && tmRecord.assigned_sales_executives && tmRecord.assigned_sales_executives.length > 0) {
                    and_conditions.push({
                        "assigned_sales_executive": { $in: tmRecord.assigned_sales_executives }
                    });
                } else {
                    and_conditions.push({ "assigned_sales_executive": { $in: [] } });
                }
            }

            // if (decoded_role === 'SALES_HEAD') {
            //     and_conditions.push({
            //         amount_approval_status: { $ne: '', $exists: true }
            //     });
            // }

            if (query?.search) {
                filterQuery.$or = [
                    { mother_name: { $regex: query.search, $options: "i" } },
                    { mobile_number: { $regex: query.search, $options: "i" } },
                    { email: { $regex: query.search, $options: "i" } },
                    { client_unique_id: { $regex: query.search, $options: "i" } },
                    { lead_unique_id: { $regex: query.search, $options: "i" } }
                ];
                delete query.search;
            }

            if (query?.status) {
                and_conditions.push({ status: query.status });
                delete query.status;
            }

            if (query?.call_outcome) {
                and_conditions.push({ call_outcome: query.call_outcome });
                delete query.call_outcome;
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

            const sort: any = { createdAt: -1 };

            if (and_conditions.length > 0) {
                if (Object.keys(filterQuery).length > 0) {
                    filterQuery = {
                        $and: [
                            ...and_conditions,
                            filterQuery
                        ]
                    };
                } else {
                    filterQuery = { $and: and_conditions };
                }
            }

            const leads: any[] = await ScellcareLead.find(filterQuery).sort(sort).lean();

            if (!Array.isArray(leads) || leads.length === 0) {
                return { url: "" };
            }

            const csvData: any[] = [];
            for (const row of leads) {
                const payoutData: any[] = await Payout.find({
                    created_by_id: row.id,
                    category: "SCELLCARE",
                    payment_status: "PAID",
                }).lean();

                let totalPaidAmount = 0;
                for (const payout of payoutData || []) {
                    totalPaidAmount += Number(payout?.amount ?? 0);
                }

                let assignedSalesExecutiveName = "";
                if (row.assigned_sales_executive) {
                    const salesExecutiveData: any = await getOne(SalesExecutive, {
                        id: row.assigned_sales_executive,
                    });
                    if (salesExecutiveData) {
                        assignedSalesExecutiveName = salesExecutiveData.full_name || "";
                    }
                }

                csvData.push({
                    "Client Unique Id": row?.client_unique_id ?? "",
                    "Lead Unique Id": row?.lead_unique_id ?? "",
                    "Name": row?.mother_name ?? "",
                    "Email": row?.email ?? "",
                    "Mobile Number": row?.mobile_number ?? "",
                    "Status": row?.status ?? "",
                    "Client Status": row?.client_status ?? "",
                    "Lead Type": row?.lead_type ?? "",
                    "Tele Calling Required": row?.tele_calling_required ?? "",
                    "Is Direct Enrollment": row?.is_direct_enrollment === true ? "Yes" : "No",
                    "Call Outcome": row?.call_outcome ?? "",
                    "Follow Up Date": row?.follow_up_date ?? "",
                    "Assigned Sales Executive": assignedSalesExecutiveName,
                    "Appointment Date": row?.appointment_date ?? "",
                    "Appointment Time": row?.appointment_time ?? "",
                    "Appointment Type": row?.appointment_type ?? "",
                    "Payment Package": row?.payment_package ?? "",
                    "Package Amount": row?.package_amount ?? 0,
                    "Total Paid Amount": (totalPaidAmount / 100).toFixed(2),
                    "Payment Type": row?.payment_type ?? "",
                    "Payment Status": row?.payment_status ?? "",
                    "Remaining Amount": row?.remaining_amount ?? 0,
                });
            }

            const csvHeader = Object.keys(csvData[0]).join(",") + "\n";
            const csvRows = csvData.map((obj: any) => Object.values(obj).join(","));
            const csvString = csvHeader + csvRows.join("\n");

            console.log("scellcare csvString", csvString);

            const buffer = Buffer.from(csvString, "utf-8");
            const wb_buffer_base64 = buffer.toString("base64");

            const fileupload_data = {
                filetype: "csv",
                module: "Scellcare",
                base64_data: wb_buffer_base64,
                extension: ".csv",
            };

            const uploadFileResp = await this.file_upload(fileupload_data);
            const response = { url: uploadFileResp?.details?.data || "" };
            return response;
        } catch (err) {
            console.error("Service Error ======================", err);
            throw err;
        }
    }

    async downloadTransvidanCsv(
        query: any
    ) {
        try {
            let filterQuery: any = {};
            let and_conditions: any[] = [];

            if (!(typeof query?.status === 'undefined')) {
                filterQuery.status = query?.status;
            }

            if (query?.search) {
                filterQuery.$or = [
                    { first_name: { $regex: query.search, $options: "i" } },
                    { last_name: { $regex: query.search, $options: "i" } },
                    { mobile_number: { $regex: query.search, $options: "i" } },
                    { email: { $regex: query.search, $options: "i" } },
                ];
                delete query.search;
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

            const sort: any = { createdAt: -1 };

            if (and_conditions.length > 0) {
                filterQuery = { "$and": and_conditions };
            }

            const cases: any[] = await Transvidan.find(filterQuery).sort(sort).lean();

            if (!Array.isArray(cases) || cases.length === 0) {
                return { url: "" };
            }

            const csvData = cases.map((row: any) => {
                const fullName = [
                    row?.first_name,
                    row?.middle_name,
                    row?.last_name
                ].filter(Boolean).join(" ");

                const dob = row?.date_of_birth
                    ? new Date(row.date_of_birth).toISOString().split("T")[0]
                    : "";

                return {
                    "Client Unique Id": row?.client_unique_id ?? "",
                    "Transvidan Unique Id": row?.transvidan_unique_id ?? "",
                    "Name": fullName || "",
                    "Date Of Birth": dob,
                    "Age": row?.age ?? "",
                    "Mobile Number": row?.mobile_number ?? "",
                    "Email": row?.email ?? "",
                    "Gender": row?.gender ?? "",
                    "Status": row?.status ?? "",
                    "Total Bags": row?.total_bags ?? 0,
                    "Payment Package Type": row?.payment_package_type ?? "",
                    "Payment Package Name": row?.payment_package_name ?? "",
                    "Payment Package Duration": row?.payment_package_duration ?? "",
                    "Payment Actual Final Amount": row?.payment_actual_final_amount ?? 0,
                    "Payment Final Amount": row?.payment_final_amount ?? 0,
                    "Payment Mode": row?.payment_mode ?? "",
                };
            });

            const csvHeader = Object.keys(csvData[0]).join(",") + "\n";
            const csvRows = csvData.map((obj: any) => Object.values(obj).join(","));
            const csvString = csvHeader + csvRows.join("\n");

            const buffer = Buffer.from(csvString, "utf-8");
            const wb_buffer_base64 = buffer.toString("base64");

            const fileupload_data = {
                filetype: "csv",
                module: "Transvidan",
                base64_data: wb_buffer_base64,
                extension: ".csv",
            };

            const uploadFileResp = await this.file_upload(fileupload_data);
            const response = { url: uploadFileResp?.details?.data || "" };
            return response;
        } catch (err) {
            console.error("Service Error ======================", err);
            throw err;
        }
    }

    

    async downloadPregenCsv(
        query: any,
        decoded: any,
        decoded_role: any
    ) {
        try {
            let filterQuery: any = {};
            let and_conditions: any[] = [];

            if (query?.search) {
                and_conditions.push({
                    $or: [
                        { first_name: { $regex: query.search, $options: "i" } },
                        { last_name: { $regex: query.search, $options: "i" } },
                        { mobile_number: { $regex: query.search, $options: "i" } },
                        { email: { $regex: query.search, $options: "i" } },
                    ],
                });
                delete query.search;
            }

            if (!(typeof query?.status === "undefined")) {
                and_conditions.push({ enrollment_step: query.status });
                delete query.status;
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

            const sort: any = { createdAt: -1 };

            if (decoded_role === "PREGEN") {
                and_conditions.push({ id: decoded.ID });
            }

            if (and_conditions.length > 0) {
                if (Object.keys(filterQuery).length > 0) {
                    filterQuery = {
                        $and: [...and_conditions, filterQuery],
                    };
                } else {
                    filterQuery = { $and: and_conditions };
                }
            }

            const clients: any[] = await Pregen.find(filterQuery).sort(sort).lean();

            if (!Array.isArray(clients) || clients.length === 0) {
                return { url: "" };
            }

            const csvData = clients.map((client: any) => {
                const fullName = [client?.first_name, client?.middle_name, client?.last_name]
                    .filter(Boolean)
                    .join(" ");

                const dob = client?.dob
                    ? new Date(client.dob).toISOString().split("T")[0]
                    : "";

                const collectionDateTime = client?.sample_collection?.collection_date_time
                    ? new Date(client.sample_collection.collection_date_time).toISOString()
                    : "";

                return {
                    "Client ID": client?.client_unique_id || "",
                    "Pregen ID": client?.pregen_unique_id || "",
                    "Name": fullName || "",
                    "DOB": dob,
                    "Gender": client?.gender || "",
                    "Mobile": client?.mobile_number || "",
                    "Email": client?.email || "",
                    "Package": client?.payment_package_type || "",
                    "Amount": (client?.payment_amount ?? 0).toString(),
                    "Payment Status": client?.payment_status || "",
                    "Status": client?.status || "",
                    "Sample Type": client?.sample_collection?.sample_type || "",
                    "Collection DateTime": collectionDateTime
                };
            });

            const csvHeader = Object.keys(csvData[0]).join(",") + "\n";
            const csvRows = csvData.map((obj: any) => Object.values(obj).join(","));

            const csvString = csvHeader + csvRows.join("\n");
            const buffer = Buffer.from(csvString, "utf-8");
            const wb_buffer_base64 = buffer.toString("base64");

            const fileupload_data = {
                filetype: "csv",
                module: "Pregen",
                base64_data: wb_buffer_base64,
                extension: ".csv",
            };

            const uploadFileResp = await this.file_upload(fileupload_data);
            const response = { url: uploadFileResp?.details?.data || "" };
            return response;
        } catch (err) {
            console.error("Service Error ======================", err);
            throw err;
        }
    }
}

export default FileUploadService



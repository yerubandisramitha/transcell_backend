import { GlobalEnv } from '../../config/env';
import { v4 as uuidv4 } from 'uuid';
import { Storage } from "@google-cloud/storage";
import ReportService from './reportService';
import { ScellcareLead, getOne } from '@transcell-backend/shared-utils';
const reportService = new ReportService();
// import xl from 'excel4node';
// import { generateRandomAlphanumeric } from '@transcell-backend/shared-utils';

class FileUploadService {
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

//     colName(n: number): string {
//         let ordA = 'A'.charCodeAt(0);
//         let ordZ = 'Z'.charCodeAt(0);
//         let len = ordZ - ordA + 1;

//         let s = "";
//         while (n >= 0) {
//             s = String.fromCharCode(n % len + ordA) + s;
//             n = Math.floor(n / len) - 1;
//         }
//         return s;
//     }

//     downloadJobDescriptionExcel = async (query: any, body: any, error_data: any, create_error_json: any) => {
//         try {
//             var wb = new xl.Workbook();

//             var styleHeading = wb.createStyle({
//                 alignment: {
//                     horizontal: ['center']
//                 },
//                 font: {
//                     size: 14,
//                     bold: true
//                 },
//                 border: {
//                     left: {
//                         style: 'thin',
//                         color: 'black',
//                     },
//                     right: {
//                         style: 'thin',
//                         color: 'black',
//                     },
//                     top: {
//                         style: 'thin',
//                         color: 'black',
//                     },
//                     bottom: {
//                         style: 'thin',
//                         color: 'black',
//                     },
//                     outline: false,
//                 },
//                 fill: {
//                     type: "pattern",
//                     patternType: 'solid',
//                     fgColor: '#99ff99'
//                 }
//             });
//             var styleSubHeading = wb.createStyle({
//                 alignment: {
//                     horizontal: ['center']
//                 },
//                 font: {
//                     size: 14,
//                     bold: true
//                 },
//                 border: {
//                     left: {
//                         style: 'thin',
//                         color: 'black',
//                     },
//                     right: {
//                         style: 'thin',
//                         color: 'black',
//                     },
//                     top: {
//                         style: 'thin',
//                         color: 'black',
//                     },
//                     bottom: {
//                         style: 'thin',
//                         color: 'black',
//                     },
//                     outline: false,
//                 },
//                 fill: {
//                     type: "pattern",
//                     patternType: 'solid',
//                     fgColor: '#ffff66'
//                 }
//             });

//             var csvScema: any = await this.scellcareLeadSchemaForCSV();

//             await Promise.all([
//                 this.jobDescriptionTemplateSheet(wb, styleHeading, styleSubHeading, csvScema?.scellcare_lead_schema, error_data),
//                 this.jobDescriptionErrorSheet(wb, styleHeading, create_error_json),
//             ]);

//             const wb_buffer = await wb.writeToBuffer();
//             const wb_buffer_base64 = wb_buffer.toString('base64');

//             let fileupload_data = {
//                 filetype: "excel",
//                 module: "excel",
//                 base64_data: wb_buffer_base64,
//                 extension: ".xlsx"
//             }

//             var uploadFileResp = await this.file_upload(fileupload_data);
//             let response = { url: uploadFileResp }
//             return response
//         } catch (err) {
//             console.error("Service Error ======================", err)
//             throw err;
//         }
//     }


//     async jobDescriptionTemplateSheet(wb: any, styleHeading: any, styleSubHeading: any, csvScema: any, error_data: any) {
//         var ws = wb.addWorksheet('Scellcare Lead');

//         var totalColumns = csvScema.map((o: any) => o.section_fields.length).reduce((sum: any, item: any) => sum + item);

//         console.log("----total columns---", totalColumns)


//         ws.cell(1, 1, 1, 1, true, true)
//             .string(`Disclaimer:Please do not edit the headers i.e, from rows 1 to 3`)
//             .style(styleHeading);
//         ws.cell(1, 2, 1, totalColumns, true)
//             .string(`Scellcare Leads`)
//             .style(styleHeading);


//         let et = 0;
//         for (var i = 0; i < csvScema.length; i++) {
//             let item = csvScema[i];
//             let st = et + 1;
//             if (item.section_fields.length > 0) {
//                 et += item.section_fields.length;
//                 ws.cell(2, st, 2, et, true).string(item.section_name)
//                     .style(styleSubHeading);

//                 for (var j = 0; j < item.section_fields.length; j++) {
//                     let sitem = item.section_fields[j];
//                     let popup = Array.isArray(sitem?.comments) ? sitem?.comments[0] : sitem?.comments
//                     let string_val = sitem.field_name
//                     if (sitem?.mandatory) {
//                         string_val = "*" + string_val
//                     }
//                     ws.cell(3, (st + j), 3, (st + j), true)
//                         .string(string_val)
//                         .style(styleSubHeading).comment(popup?.heading + "\n" + popup?.comment_text + "\n" + JSON.stringify(popup?.key_details));
//                     // console.log("${this.colName((st+j)-1)}4",this.colName((st+j)-1));

//                     switch (sitem.type) {
//                         case "text": {
//                             ws.addDataValidation({
//                                 type: 'textLength',
//                                 allowBlank: true,
//                                 prompt: sitem.input_info,
//                                 errorTitle: 'Invalid Option',
//                                 operator: 'greaterThanOrEqual',
//                                 formulas: [sitem?.min, sitem?.max],
//                                 error: sitem.error_info,
//                                 sqref: `${this.colName((st + j) - 1)}4:${this.colName((st + j) - 1)}100`
//                             });
//                             break;
//                         }
//                         case "dropdown": {
//                             // console.log("-----------",st,sitem.type)
//                             ws.addDataValidation({
//                                 type: 'list',
//                                 allowBlank: true,
//                                 prompt: sitem.input_info,
//                                 errorTitle: 'Invalid Option',
//                                 error: sitem.error_info,
//                                 showDropDown: true,
//                                 sqref: `${this.colName((st + j) - 1)}4:${this.colName((st + j) - 1)}100`,
//                                 formulas: [sitem.dropdown.slice(0, 40).toString()],
//                             });
//                             break;

//                         }
//                         case "decimal": {
//                             // console.log("-----------",st,sitem.type)
//                             ws.addDataValidation({
//                                 type: 'decimal',
//                                 allowBlank: true,
//                                 prompt: sitem.input_info,
//                                 errorTitle: 'Invalid Option',
//                                 error: sitem.error_info,
//                                 showDropDown: true,
//                                 sqref: `${this.colName((st + j) - 1)}4:${this.colName((st + j) - 1)}100`,
//                                 formulas: [sitem?.min, 999999],
//                                 // formulas: [sitem.dropdown.slice(0, 15).toString()],
//                             });
//                             break;
//                         }
//                         case "phone": {
//                             ws.addDataValidation({
//                                 type: 'textLength',
//                                 allowBlank: true,
//                                 prompt: sitem.input_info,
//                                 errorTitle: 'Invalid Option',
//                                 operator: 'equal',
//                                 formulas: [10],
//                                 // formulas:[`AND(ISNUMBER(VALUE(${this.colName((st+j)-1)}4:${this.colName((st+j)-1)}100)))`],
//                                 error: sitem.error_info,
//                                 sqref: `${this.colName((st + j) - 1)}4:${this.colName((st + j) - 1)}100`
//                             });
//                             break;
//                         }
//                         case "date": {
//                             ws.addDataValidation({
//                                 type: 'date',
//                                 allowBlank: false, // Allow empty cells
//                                 prompt: sitem.input_info, // Prompt message for the input
//                                 errorTitle: 'Invalid Date',
//                                 error: sitem.error_info, // Error message for invalid dates
//                                 formula1: 'AND(ISDATE(' + this.colName((st + j) - 1) + '4:' + this.colName((st + j) - 1) + '100), ' +
//                                     'ISNUMBER(VALUE(MID(' + this.colName((st + j) - 1) + '4:' + this.colName((st + j) - 1) + '100, 1, 4))), ' +
//                                     'MID(' + this.colName((st + j) - 1) + '4:' + this.colName((st + j) - 1) + '100, 5, 1) = "-", ' +
//                                     'ISNUMBER(VALUE(MID(' + this.colName((st + j) - 1) + '4:' + this.colName((st + j) - 1) + '100, 6, 2))), ' +
//                                     'MID(' + this.colName((st + j) - 1) + '4:' + this.colName((st + j) - 1) + '100, 8, 1) = "-", ' +
//                                     'ISNUMBER(VALUE(MID(' + this.colName((st + j) - 1) + '4:' + this.colName((st + j) - 1) + '100, 9, 2)))',
//                                 sqref: `${this.colName((st + j) - 1)}4:${this.colName((st + j) - 1)}100` // Range of cells to apply validation
//                             });
//                             break;
//                         }
//                     }
//                 }
//             }
//         }


//         for (var i = 1; i <= totalColumns; i++) {
//             ws.column(i).setWidth(50);
//         }

//         const redColor = '#FF0000';
//         if (error_data && error_data.length > 0) {
//             // Iterate over each record in error_data and write it to the worksheet
//             for (let i = 0; i < error_data.length; i++) {
//                 let rowData = error_data[i]; // Get the current record from error_data
//                 // Write rowData to the worksheet starting from row number 5
//                 for (let col = 1; col <= rowData.length; col++) {
//                     console.log(5 + i, col, rowData[col - 1])
//                     let value = rowData[col - 1];
//                     let cell = ws.cell(4 + i, col);
//                     if (value === null) {
//                         cell.style({
//                             fill: {
//                                 type: 'pattern',
//                                 patternType: 'solid',
//                                 fgColor: redColor
//                             }
//                         });
//                     } else if (typeof value === 'string') {
//                         cell.string(value); // Write string value to the cell
//                     } else if (typeof value === 'number') {
//                         cell.number(value); // Write number value to the cell
//                     } else if (typeof value === 'boolean') {
//                         cell.bool(value);
//                     } else if (value?.hyperlink) {
//                         cell.string(value?.hyperlink); // Write string value to the cell
//                     } else if (typeof value === 'object') {
//                         // console.log("ddddddddddddd",JSON.stringify(value))
//                         // cell.string(JSON.stringify(value)); 
//                         if (value instanceof Date) {
//                             cell.date(value); // Write date object directly to the cell
//                         }
//                     } else {
//                         // Handle other data types here, or simply leave the cell empty
//                         cell.string(''); // Empty string for unsupported types
//                     }

//                 }
//             }
//         }

//         ws.column(4).freeze(4);


//     }

//     async jobDescriptionErrorSheet(wb: any, styleHeading: any, create_error_json: any) {
//         console.log("create_error_json ==> ", JSON.stringify(create_error_json))


//         if (create_error_json?.length > 0) {
//             var create_errors = wb.addWorksheet('errors');
//             for (let i = 0; i < create_error_json.length; i++) {
//                 let ErrorObj = create_error_json[i];


//                 console.log("cccccccccccccccccccccccccc", ErrorObj);


//                 create_errors.cell(1, 1).string('S.no').style(styleHeading);
//                 create_errors.cell(1, 2).string('Client Unique ID').style(styleHeading);
//                 create_errors.cell(1, 3).string('Error').style(styleHeading);

//                 create_errors.cell(i + 2, 1).number(i + 1);
//                 create_errors.cell(i + 2, 2).string(ErrorObj?.client_unique_id || ErrorObj?.course_id || '');
//                 create_errors.cell(i + 2, 3).string(ErrorObj.error);

//                 // for (let j = 0; j < ErrorObj?.courses.length; j++) {
//                 //     let ErrorObj1 = ErrorObj?.courses[j];

//                 //     console.log("cccccccccccccccccccccccccc",ErrorObj1);


//                 //     create_errors.cell(1, 1).string('S.no').style(styleHeading);
//                 //     create_errors.cell(1, 2).string('Course Id').style(styleHeading);
//                 //     create_errors.cell(1, 3).string('Error').style(styleHeading);

//                 //     create_errors.cell(j + 2, 1).number(j + 1); // Assuming 'Row' property exists in the error object
//                 //     create_errors.cell(j + 2, 2).string(ErrorObj1?.course_id); // Assuming 'Row' property exists in the error object
//                 //     create_errors.cell(j + 2, 3).string(ErrorObj1.error); // Assuming 'error' property exists in the error object
//                 // }

//             }


//         }
//     }

//     async scellcareLeadSchemaForCSV() {

//         let ScellcareLeadCsvSchema = [
//             {
//                 section_name: 'Mother Information',
//                 section_fields: [
//                     {
//                         field_name: 'Mother Name',
//                         type: 'text',
//                         min: 2,
//                         max: 100,
//                         mandatory: true,
//                         input_info: 'Please enter the Mother Name',
//                         error_info: 'Mother Name should contain atleast 2 characters',
//                         comments: {
//                             heading: 'Rules',
//                             comment_text: 'Mother Name should contain atleast 2 characters',
//                             key_details: { model: 'scellcare_lead', field_key: 'mother_name' },
//                         },
//                         prompt: 'enter the mother name',
//                         dropdown: [],
//                     },
//                     {
//                         field_name: 'Mother Date of Birth',
//                         type: 'date',
//                         min: 0,
//                         max: 0,
//                         mandatory: true,
//                         input_info: 'Please enter the Mother Date of Birth (YYYY-MM-DD)',
//                         error_info: 'Please enter a valid date in YYYY-MM-DD format',
//                         comments: {
//                             heading: 'Rules',
//                             comment_text: 'Date format should be YYYY-MM-DD',
//                             key_details: { model: 'scellcare_lead', field_key: 'mother_dob' },
//                         },
//                         prompt: 'enter the date of birth',
//                         dropdown: [],
//                     }
//                 ]
//             },
//             {
//                 section_name: 'Father Information',
//                 section_fields: [
//                     {
//                         field_name: 'Father Name',
//                         type: 'text',
//                         min: 2,
//                         max: 100,
//                         mandatory: true,
//                         input_info: 'Please enter the Father Name',
//                         error_info: 'Father Name should contain atleast 2 characters',
//                         comments: {
//                             heading: 'Rules',
//                             comment_text: 'Father Name should contain atleast 2 characters',
//                             key_details: { model: 'scellcare_lead', field_key: 'father_name' },
//                         },
//                         prompt: 'enter the father name',
//                         dropdown: [],
//                     },
//                     {
//                         field_name: 'Father Date of Birth',
//                         type: 'date',
//                         min: 0,
//                         max: 0,
//                         mandatory: true,
//                         input_info: 'Please enter the Father Date of Birth (YYYY-MM-DD)',
//                         error_info: 'Please enter a valid date in YYYY-MM-DD format',
//                         comments: {
//                             heading: 'Rules',
//                             comment_text: 'Date format should be YYYY-MM-DD',
//                             key_details: { model: 'scellcare_lead', field_key: 'father_dob' },
//                         },
//                         prompt: 'enter the date of birth',
//                         dropdown: [],
//                     }
//                 ]
//             },
//             {
//                 section_name: 'Contact Information',
//                 section_fields: [
//                     {
//                         field_name: 'Mobile Number',
//                         type: 'phone',
//                         min: 10,
//                         max: 10,
//                         mandatory: true,
//                         input_info: 'Please enter the Mobile Number',
//                         error_info: 'Mobile Number should be 10 digits',
//                         comments: {
//                             heading: 'Rules',
//                             comment_text: 'Mobile Number should be 10 digits',
//                             key_details: { model: 'scellcare_lead', field_key: 'mobile_number' },
//                         },
//                         prompt: 'enter the mobile number',
//                         dropdown: [],
//                     },
//                     {
//                         field_name: 'Alternate Number',
//                         type: 'phone',
//                         min: 10,
//                         max: 10,
//                         mandatory: true,
//                         input_info: 'Please enter the Alternate Number',
//                         error_info: 'Alternate Number should be 10 digits',
//                         comments: {
//                             heading: 'Rules',
//                             comment_text: 'Alternate Number should be 10 digits',
//                             key_details: { model: 'scellcare_lead', field_key: 'alternate_number' },
//                         },
//                         prompt: 'enter the alternate number',
//                         dropdown: [],
//                     },
//                     {
//                         field_name: 'Email',
//                         type: 'text',
//                         min: 5,
//                         max: 100,
//                         mandatory: true,
//                         input_info: 'Please enter the Email',
//                         error_info: 'Email should be a valid email address',
//                         comments: {
//                             heading: 'Rules',
//                             comment_text: 'Email should be a valid email address',
//                             key_details: { model: 'scellcare_lead', field_key: 'email' },
//                         },
//                         prompt: 'enter the email',
//                         dropdown: [],
//                     }
//                 ]
//             },
//             {
//                 section_name: 'Lead Information',
//                 section_fields: [
//                     {
//                         field_name: 'Delivery Due Date',
//                         type: 'date',
//                         min: 0,
//                         max: 0,
//                         mandatory: true,
//                         input_info: 'Please enter the Delivery Due Date (YYYY-MM-DD)',
//                         error_info: 'Please enter a valid date in YYYY-MM-DD format',
//                         comments: {
//                             heading: 'Rules',
//                             comment_text: 'Date format should be YYYY-MM-DD',
//                             key_details: { model: 'scellcare_lead', field_key: 'delivery_due_date' },
//                         },
//                         prompt: 'enter the delivery due date',
//                         dropdown: [],
//                     },
//                     {
//                         field_name: 'Lead Type',
//                         type: 'dropdown',
//                         min: 0,
//                         max: 0,
//                         mandatory: true,
//                         input_info: 'Please select the Lead Type',
//                         error_info: 'Please select a valid Lead Type',
//                         comments: {
//                             heading: 'Rules',
//                             comment_text: 'Select from available options',
//                             key_details: { model: 'scellcare_lead', field_key: 'lead_type' },
//                         },
//                         prompt: 'select the lead type',
//                         dropdown: ['in-person', 'social-media', 'referral', 'other'],
//                     },
//                     {
//                         field_name: 'Tele Calling Required',
//                         type: 'dropdown',
//                         min: 0,
//                         max: 0,
//                         mandatory: true,
//                         input_info: 'Please select if Tele Calling is Required',
//                         error_info: 'Please select yes or no',
//                         comments: {
//                             heading: 'Rules',
//                             comment_text: 'Select yes or no',
//                             key_details: { model: 'scellcare_lead', field_key: 'tele_calling_required' },
//                         },
//                         prompt: 'select yes or no',
//                         dropdown: ['yes', 'no'],
//                     },
//                     {
//                         field_name: 'Remarks',
//                         type: 'text',
//                         min: 0,
//                         max: 500,
//                         mandatory: true,
//                         input_info: 'Please enter any Remarks',
//                         error_info: 'Remarks should not exceed 500 characters',
//                         comments: {
//                             heading: 'Rules',
//                             comment_text: 'Remarks should not exceed 500 characters',
//                             key_details: { model: 'scellcare_lead', field_key: 'remarks' },
//                         },
//                         prompt: 'enter the remarks',
//                         dropdown: [],
//                     }
//                 ]
//             }
//         ];


//         let response = {
//             scellcare_lead_schema: ScellcareLeadCsvSchema
//         }

//         return response;

//     }

//     uploadJobDescriptionExcel = async (query:any,body:any) => {
//       try{
//           // const { body, params, headers } = req;
//           // let decoded = await jwtInstance.verify(headers.authorization.split(" ")[1]);
//           console.log("qqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq",query);
          
//           let uploaded_link=body?.link
//           const excelHelper = new ExcelHelper();
//           var excel_to_json:any = await excelHelper.readExcelFile(uploaded_link);
//           console.log("Disclaimer", excel_to_json.length);
//           var csvScema:any = await this.scellcareLeadSchemaForCSV();
//           console.log("ssssssssssssss", csvScema);

//           var allCourseColumnsFromcsvScema: any[] = [];
          
//           // Iterate over course_schema
//           for (var a = 0; a < csvScema?.job_description_schema.length; a++) {
//             for (var j = 0; j < csvScema?.job_description_schema[a].section_fields.length; j++) {
              
//               allCourseColumnsFromcsvScema.push(
//                 csvScema?.job_description_schema[a].section_fields[j]
//               );
//             }
//           }
          
          

//         console.log("allCourseColumnsFromcsvScema",allCourseColumnsFromcsvScema);
//         var jobDescriptionModels=[];
//         var errors=[];
//         var success=[];
//         let error_json_data = []
//         let create_error_json_data=[]

//         let success_records=[]


//         for(var i=0; i<1; i++){
//           // console.log("111111111111111111111111111111111111111111");
          
//           for(var j=3; j<excel_to_json[i].length; j++){
//             // console.log("excel_to_json[i]",excel_to_json[i][j]);
//             let mandatory_flag=false
//             var course_row:any={}
//             for(var k=0; k<excel_to_json[i][j].length; k++){
//               var CoursekeyInfo=allCourseColumnsFromcsvScema[k]?.comments?.key_details || allCourseColumnsFromcsvScema[k]?.comments[0]?.key_details;

//               // console.log("vvvvvvvvvvvvvvv",excel_to_json[i][j][k]);
//               // console.log("CoursekeyInfo",CoursekeyInfo);
//               console.log("allCourseColumnsFromcsvScema[k]?.mandatory",excel_to_json[i][j][k], allCourseColumnsFromcsvScema[k]?.mandatory);
              

//               if(allCourseColumnsFromcsvScema[k]?.mandatory==true && (excel_to_json[i][j][k]==undefined || excel_to_json[i][j][k]==null)){
//                 console.log("errrrrrrrrrrrr");
                
//                 mandatory_flag=true
//                 errors.push({Row:j-3, error:`${allCourseColumnsFromcsvScema[k]?.field_name} cannot be null`})
//                 create_error_json_data.push({Row:j-3,course_id:excel_to_json[i][j][1], error:`${allCourseColumnsFromcsvScema[k]?.field_name} cannot be null`})
                
//             }else{
//                 if(excel_to_json[i][j][k]==undefined || excel_to_json[i][j][k]==null || excel_to_json[i][j][k]==""){
//                    excel_to_json[i][j][k]="" 
//                 }
//             }

//            switch(CoursekeyInfo?.model){
//               case "job_description":{
//                 if(CoursekeyInfo?.field_key == 'name' && excel_to_json[i][j][k]!=null){
//                   course_row[CoursekeyInfo?.field_key]=excel_to_json[i][j][k];
//                 }else if(CoursekeyInfo?.field_key == 'description' && excel_to_json[i][j][k]!=null){
//                   course_row[CoursekeyInfo?.field_key]=excel_to_json[i][j][k];
//                 }

//                 break;

//               }
//             }
              
//             }

//             console.log("mandatory_flag",mandatory_flag);
//             console.log("course_row",course_row);
            
            
//           if(mandatory_flag==false){      
//               jobDescriptionModels.push(course_row);
//           }

//           if(mandatory_flag){
//             error_json_data.push(excel_to_json[i][j])
//               console.log("skipped that record...")
//               continue
//           }else{
//              success_records.push(excel_to_json[i][j])  
//           }
            

//           }

//         }
//       console.log("jobDescriptionModels",jobDescriptionModels);

//       for(var i=0; i<jobDescriptionModels.length; i++){
//         try{
//           var job_description_data=jobDescriptionModels[i];
//           job_description_data.company_id = 1;
//           job_description_data.created_by_id = query?.created_by_id;
//           job_description_data.code = await generateRandomAlphanumeric(8)
//         //   let job_description_create = await job_description_service.create(job_description_data)
//         //   console.log("created----------",job_description_create);
         
          
//           success.push(i);
//         }catch(err){
//           errors.push({Row:i, error:err});
//           // create_error_json_data.push({Row:i,sku_id:data.sku_id, error:err});
//           console.log("--------error in error log-------",err)
//           continue;
//       }
//       }

            

//       console.log("error_json_data",JSON.stringify(error_json_data));
//       console.log("create_error_json_data",JSON.stringify(create_error_json_data));
    


//       try {
//         // var select = { id: true };
//         var payload:any = {
//           uploaded_file: uploaded_link,
//           succes_count: success.length,
//           failure_count: error_json_data.length,
//           total: excel_to_json[0]?.length - 3,
//           module_name: 'JOB_DESCRIPTION',
//           created_by_id: query?.created_by_id,
//           company_id: 1,
//         };
  
//         if (error_json_data.length > 0) {
//           let resp_url = await this.downloadJobDescriptionExcel({},{},error_json_data,create_error_json_data)
//           console.log('url=============>', resp_url?.url);
//           payload['error_log_file'] = resp_url?.url;
//         } else {
//           console.log('no errossss------------');
//         }
  
//         // this.csvRepo.create(DBNAMES.DATABASE_URL, GlobalEnv.DATABASE_URL, select, payload);
//       } catch (err) {}


//          return {}
           
//       } catch (err) {
//           console.error("Service Error ======================", err)
//           throw err;
//       }
//   }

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
            const uniqueId = uuidv4();
            const extension = '.pdf';
            const filename = `Complete_Report_${clientId}-${uniqueId}${extension}`;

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
}

export default FileUploadService



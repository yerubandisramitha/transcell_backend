
import Service from "./service";
const newService = new Service()
import { apiResponse ,JsonWebToken} from "@transcell-backend/shared-utils";

const jsonWebToken = new JsonWebToken();

class Handler {

    async file_upload(req: any, res: any, next: any) {
         try {

            let { filetype="",module="", base64_data="", extension="" } = req.body;
             try {

                let fileupload_data = {
                    filetype:filetype,
                    module:module,
                    base64_data:base64_data,
                    extension:extension
                }

                let rp=await newService.file_upload(fileupload_data)
                res.status(200).json({
                    "meta": {
                        "status": true,
                        "message": "link created successfully"
                    },
                    "data": {
                        "link": rp.details.data
                    }
                });
            } catch (err) {
                return res.status(400).json(apiResponse.FAILURE_RESP({}, {
                    name: "Error occurred during file upload",
                    message: err
                }, "Error occurred during file upload"))
            }
        
        
        }  catch (err) {
            next(err);
        }
    }

    async generateReport(req: any, res: any, next: any) {
        try {
            const { lead_id } = req.params;

            if (!lead_id) {
                return res.status(400).json(apiResponse.FAILURE_RESP({}, {
                    name: "Missing Lead ID",
                    message: "lead_id is required in params"
                }, "Missing Lead ID"));
            }

            const result = await newService.generateAndUploadReport(lead_id);

            res.status(200).json({
                "meta": {
                    "status": true,
                    "message": "Report generated successfully"
                },
                "data": {
                    "link": result.details.link,
                    "filename": "Client Report"
                }
            });

        } catch (err: any) {
            return res.status(400).json(apiResponse.FAILURE_RESP({}, {
                name: "Error occurred during report generation",
                message: err.message || err
            }, "Error occurred during report generation"));
        }
    }

    async downloadScellcareLeadExcel  (req:any, res:any) {
      try {
        // let { body } = req
        // let resp = await newService.downloadScellcareLeadExcel({},body,{},{})
        let resp = { url: "https://storage.googleapis.com/transcell-bucket/excel/excel/file-0e52dc9b-817f-49e8-98c5-195812db4d2a.xlsx" }
        res.status(200).json(apiResponse.SUCCESS_RESP(resp, "Downloaded Successfully"));
           
      } catch (err) {
          console.error("Service Error ======================", err)
          throw err;
      }
    }

    async UploadScellcareLeadExcel(req:any, res:any, next:any){
        try {
            let { body, headers } = req
            let decoded = await jsonWebToken.verify((headers.authorization).split(" ")[1]);
            const{ link}=body;
            
            console.log("link", link);

            newService.uploadScellcareLeadExcel({created_by_id: decoded.ID}, link);
             
            res.status(200).json({
                "meta": {
                    "status": true,
                    "message": "Upload In-Progress, please wait some time...",
                },
                "data": {}
            });

        } catch (err) {
            console.log("Handler Error ===========>>>> ", err)
            next(err);
        }
    }

    async downloadSalesExecutiveExcel  (req:any, res:any) {
      try {
        let { body } = req
        let resp = await newService.downloadSalesExecutiveExcel({},body,{},{})
        // let resp = { url: "https://storage.googleapis.com/transcell-bucket/excel/Sales Executive/file-5123acbb-bb20-4221-a9c2-e146c6555ffa.xlsx" }
        res.status(200).json(apiResponse.SUCCESS_RESP(resp, "Downloaded Successfully"));
           
      } catch (err) {
          console.error("Service Error ======================", err)
          throw err;
      }
    }

    async UploadSalesExecutiveExcel(req:any, res:any, next:any){
        try {
            let { body, headers } = req
            let decoded = await jsonWebToken.verify((headers.authorization).split(" ")[1]);
            const{ link}=body;
            
            console.log("link", link);

            newService.uploadSalesExecutiveExcel({created_by_id: decoded.ID}, link);
             
            res.status(200).json({
                "meta": {
                    "status": true,
                    "message": "Upload In-Progress, please wait some time...",
                },
                "data": {}
            });

        } catch (err) {
            console.log("Handler Error ===========>>>> ", err)
            next(err);
        }
    }

    async downloadHospitalExcel  (req:any, res:any) {
      try {
        let { body } = req
        let resp = await newService.downloadHospitalExcel({},body,{},{})
        // let resp = { url: "https://storage.googleapis.com/transcell-bucket/excel/Sales Executive/file-5123acbb-bb20-4221-a9c2-e146c6555ffa.xlsx" }
        res.status(200).json(apiResponse.SUCCESS_RESP(resp, "Downloaded Successfully"));
           
      } catch (err) {
          console.error("Service Error ======================", err)
          throw err;
      }
    }

    async UploadHospitalExcel(req:any, res:any, next:any){
        try {
            let { body, headers } = req
            let decoded = await jsonWebToken.verify((headers.authorization).split(" ")[1]);
            const{ link}=body;
            
            // console.log("hospitalink", link);

            newService.uploadHospitalExcel({created_by_id: decoded.ID}, link);
             
            res.status(200).json({
                "meta": {
                    "status": true,
                    "message": "Upload In-Progress, please wait some time...",
                },
                "data": {}
            });

        } catch (err) {
            console.log("Handler Error ===========>>>> ", err)
            next(err);
        }
    }

    async uploadElisaData(req: any, res: any, next: any) {
        try {
            let { base64_data = "", extension = "" } = req.body;

            // Validate extension for ELISA data (CSV and Excel only)
            const allowedExtensions = ['.csv', '.xls', '.xlsx'];
            const fileExtension = extension.toLowerCase();

            if (!allowedExtensions.includes(fileExtension)) {
                return res.status(400).json(apiResponse.FAILURE_RESP({}, {
                    name: "Invalid File Type",
                    message: "ELISA data files must be CSV or Excel (.csv, .xls, .xlsx)"
                }, "Invalid File Type"));
            }

            if (!base64_data) {
                return res.status(400).json(apiResponse.FAILURE_RESP({}, {
                    name: "Missing File Data",
                    message: "base64_data is required"
                }, "Missing File Data"));
            }

            let fileupload_data = {
                filetype: "batch_testing",
                module: "elisa_data",
                base64_data: base64_data,
                extension: fileExtension
            };

            let rp = await newService.file_upload(fileupload_data);
            res.status(200).json({
                "meta": {
                    "status": true,
                    "message": "ELISA data file uploaded successfully"
                },
                "data": {
                    "link": rp.details.data
                }
            });
        } catch (err) {
            return res.status(400).json(apiResponse.FAILURE_RESP({}, {
                name: "Error occurred during ELISA data file upload",
                message: err
            }, "Error occurred during ELISA data file upload"));
        }
    }

    async uploadFlowData(req: any, res: any, next: any) {
        try {
            let { base64_data = "", extension = "" } = req.body;

            // Validate extension for Flow data (CSV, PDF, and Excel)
            const allowedExtensions = ['.csv', '.pdf', '.xls', '.xlsx'];
            const fileExtension = extension.toLowerCase();

            if (!allowedExtensions.includes(fileExtension)) {
                return res.status(400).json(apiResponse.FAILURE_RESP({}, {
                    name: "Invalid File Type",
                    message: "Flow data files must be CSV, PDF, or Excel (.csv, .pdf, .xls, .xlsx)"
                }, "Invalid File Type"));
            }

            if (!base64_data) {
                return res.status(400).json(apiResponse.FAILURE_RESP({}, {
                    name: "Missing File Data",
                    message: "base64_data is required"
                }, "Missing File Data"));
            }

            let fileupload_data = {
                filetype: "batch_testing",
                module: "flow_data",
                base64_data: base64_data,
                extension: fileExtension
            };

            let rp = await newService.file_upload(fileupload_data);
            res.status(200).json({
                "meta": {
                    "status": true,
                    "message": "Flow data file uploaded successfully"
                },
                "data": {
                    "link": rp.details.data
                }
            });
        } catch (err) {
            return res.status(400).json(apiResponse.FAILURE_RESP({}, {
                name: "Error occurred during flow data file upload",
                message: err
            }, "Error occurred during flow data file upload"));
        }
    }

}

export default Handler



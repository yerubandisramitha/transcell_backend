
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

    async generateClientAgreement(req: any, res: any, next: any) {
        try {
            const { lead_id } = req.params;

            if (!lead_id) {
                return res.status(400).json(apiResponse.FAILURE_RESP({}, {
                    name: "Missing Lead ID",
                    message: "lead_id is required in params"
                }, "Missing Lead ID"));
            }

            const result = await newService.generateAndUploadClientAgreement(lead_id);

            res.status(200).json({
                "meta": {
                    "status": true,
                    "message": "Client Agreement PDF generated successfully"
                },
                "data": {
                    "link": result.details.link,
                    "filename": result.details.filename
                }
            });

        } catch (err: any) {
            return res.status(400).json(apiResponse.FAILURE_RESP({}, {
                name: "Error occurred during client agreement PDF generation",
                message: err.message || err
            }, "Error occurred during client agreement PDF generation"));
        }
    }

    async generateProductAccountabilityRecordPDF(req: any, res: any, next: any) {
        try {
            const { case_id } = req.params;

            if (!case_id) {
                return res.status(400).json(apiResponse.FAILURE_RESP({}, {
                    name: "Missing Case ID",
                    message: "case_id is required in params"
                }, "Missing Case ID"));
            }

            const result = await newService.generateAndUploadProductAccountabilityRecord(case_id);

            return res.status(200).json({
                "meta": {
                    "status": true,
                    "message": "Product Accountability Record PDF generated successfully"
                },
                "data": {
                    "link": result.details.link,
                    "filename": result.details.filename
                }
            });
        } catch (err: any) {
            return res.status(400).json(apiResponse.FAILURE_RESP({}, {
                name: "Error occurred during PDF generation",
                message: err.message || err
            }, "Error occurred during PDF generation"));
        }
    }

    async generateCD34AccountabilityRecordPDF(req: any, res: any, next: any) {
        try {
            const { case_id } = req.params;

            if (!case_id) {
                return res.status(400).json(apiResponse.FAILURE_RESP({}, {
                    name: "Missing Case ID",
                    message: "case_id is required in params"
                }, "Missing Case ID"));
            }

            const result = await newService.generateAndUploadCD34AccountabilityRecord(case_id);

            return res.status(200).json({
                "meta": {
                    "status": true,
                    "message": "CD34 Accountability Record PDF generated successfully"
                },
                "data": {
                    "link": result.details.link,
                    "filename": result.details.filename
                }
            });
        } catch (err: any) {
            return res.status(400).json(apiResponse.FAILURE_RESP({}, {
                name: "Error occurred during PDF generation",
                message: err.message || err
            }, "Error occurred during PDF generation"));
        }
    }

    async generateTCRAccountabilityRecordPDF(req: any, res: any, next: any) {
        try {
            const { case_id } = req.params;

            if (!case_id) {
                return res.status(400).json(apiResponse.FAILURE_RESP({}, {
                    name: "Missing Case ID",
                    message: "case_id is required in params"
                }, "Missing Case ID"));
            }

            const result = await newService.generateAndUploadTCRAccountabilityRecord(case_id);

            return res.status(200).json({
                "meta": {
                    "status": true,
                    "message": "TCR Accountability Record PDF generated successfully"
                },
                "data": {
                    "link": result.details.link,
                    "filename": result.details.filename
                }
            });
        } catch (err: any) {
            return res.status(400).json(apiResponse.FAILURE_RESP({}, {
                name: "Error occurred during PDF generation",
                message: err.message || err
            }, "Error occurred during PDF generation"));
        }
    }

    async downloadScellcareLeadExcel  (req:any, res:any) {
      try {
        let { body } = req
        let resp = await newService.downloadScellcareLeadExcel({},body,{},{})
        // let resp = { url: "https://storage.googleapis.com/transcell-bucket/excel/excel/file-0e52dc9b-817f-49e8-98c5-195812db4d2a.xlsx" }
        res.status(200).json(apiResponse.SUCCESS_RESP(resp, "Downloaded Successfully"));
           
      } catch (err) {
          console.error("Service Error ======================", err)
          throw err;
      }
    }

    async downloadPregenCreateExcel(req: any, res: any) {
      try {
        const resp = await newService.downloadPregenCreateExcel({}, {}, [], []);
        res.status(200).json(apiResponse.SUCCESS_RESP(resp, "Downloaded Successfully"));
      } catch (err) {
        console.error("Service Error downloadPregenCreateExcel ======================", err);
        throw err;
      }
    }

    async downloadTransvidanCreateExcel(req: any, res: any) {
      try {
        const resp = await newService.downloadTransvidanCreateExcel({}, {}, [], []);
        res.status(200).json(apiResponse.SUCCESS_RESP(resp, "Downloaded Successfully"));
      } catch (err) {
        console.error("Service Error downloadTransvidanCreateExcel ======================", err);
        throw err;
      }
    }

    async downloadMesenCollectionCreateExcel(req: any, res: any) {
      try {
        const resp = await newService.downloadMesenCollectionCreateExcel({}, {}, [], []);
        res.status(200).json(apiResponse.SUCCESS_RESP(resp, "Downloaded Successfully"));
      } catch (err) {
        console.error("Service Error downloadMesenCollectionCreateExcel ======================", err);
        throw err;
      }
    }

    async UploadPregenCreateExcel(req: any, res: any, next: any) {
      try {
        console.log("UploadPregenCreateExcel");
        const { body, headers } = req;
        const decoded = await jsonWebToken.verify((headers.authorization).split(" ")[1]);
        const { link } = body;
        newService.uploadPregenCreateExcel({ created_by_id: decoded.ID }, link);
        res.status(200).json({
          meta: { status: true, message: "Upload In-Progress, please wait some time..." },
          data: {},
        });
      } catch (err) {
        console.log("Handler Error UploadPregenCreateExcel ===========>>>> ", err);
        next(err);
      }
    }

    async UploadTransvidanCreateExcel(req: any, res: any, next: any) {
      try {
        const { body, headers } = req;
        const decoded = await jsonWebToken.verify((headers.authorization).split(" ")[1]);
        const { link } = body;
        newService.uploadTransvidanCreateExcel({ created_by_id: decoded.ID }, link);
        res.status(200).json({
          meta: { status: true, message: "Upload In-Progress, please wait some time..." },
          data: {},
        });
      } catch (err) {
        console.log("Handler Error UploadTransvidanCreateExcel ===========>>>> ", err);
        next(err);
      }
    }

    async UploadMesenCollectionCreateExcel(req: any, res: any, next: any) {
      try {
        const { body, headers } = req;
        const decoded = await jsonWebToken.verify((headers.authorization).split(" ")[1]);
        const { link } = body;
        newService.uploadMesenCollectionCreateExcel({ created_by_id: decoded.ID }, link);
        res.status(200).json({
          meta: { status: true, message: "Upload In-Progress, please wait some time..." },
          data: {},
        });
      } catch (err) {
        console.log("Handler Error UploadMesenCollectionCreateExcel ===========>>>> ", err);
        next(err);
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

    async downloadPregenExcel(req: any, res: any, next: any) {
        try {
            const { query, headers } = req;
            const decoded = await jsonWebToken.verify((headers.authorization).split(" ")[1]);
            const decoded_role: any = (typeof decoded.role === 'string') ? decoded.role : decoded?.role?.code;

            const resp = await newService.downloadPregenCsv(query, decoded, decoded_role);

            res.status(200).json(apiResponse.SUCCESS_RESP(resp, "Downloaded Successfully"));
        } catch (err) {
            console.log("Handler Error ===========>>>> ", err);
            next(err);
        }
    }

    async downloadPayoutCsv(req: any, res: any, next: any) {
        try {
            const { query, headers } = req;
            const decoded = await jsonWebToken.verify((headers.authorization).split(" ")[1]);
            const decoded_role: any = (typeof decoded.role === 'string') ? decoded.role : decoded?.role?.code;

            const resp = await newService.downloadPayoutCsv(query, decoded, decoded_role);

            res.status(200).json(apiResponse.SUCCESS_RESP(resp, "Downloaded Successfully"));
        } catch (err) {
            console.log("Handler Error ===========>>>> ", err);
            next(err);
        }
    }

    async downloadScellcareCsv(req: any, res: any, next: any) {
        try {
            const { query, headers } = req;
            const decoded = await jsonWebToken.verify((headers.authorization).split(" ")[1]);
            const decoded_role: any = (typeof decoded.role === 'string') ? decoded.role : decoded?.role?.code;

            const resp = await newService.downloadScellcareCsv(query, decoded, decoded_role);

            res.status(200).json(apiResponse.SUCCESS_RESP(resp, "Downloaded Successfully"));
        } catch (err) {
            console.log("Handler Error ===========>>>> ", err);
            next(err);
        }
    }

    async downloadTransvidanCsv(req: any, res: any, next: any) {
        try {
            const { query } = req;
            const resp = await newService.downloadTransvidanCsv(query);

            res.status(200).json(apiResponse.SUCCESS_RESP(resp, "Downloaded Successfully"));
        } catch (err) {
            console.log("Handler Error ===========>>>> ", err);
            next(err);
        }
    }
}

export default Handler



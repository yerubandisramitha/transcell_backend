
import Service from "./service";
const newService = new Service()
// import { apiResponse ,JsonWebToken} from "@transcell-backend/shared-utils";
import { apiResponse} from "@transcell-backend/shared-utils";

// const jsonWebToken = new JsonWebToken();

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


}

export default Handler



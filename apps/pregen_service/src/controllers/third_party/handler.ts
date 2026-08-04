import Service from "./service";
const newService = new Service();
import { apiResponse } from "@transcell-backend/shared-utils";

class Handler {
    async getSingleSampleStatus(req: any, res: any, next: any) {
        try {
            const { transcell_patient_id } = req.query;
            if (!transcell_patient_id) {
                return res.status(400).json(apiResponse.FAILURE_RESP({}, { name: "Validation Error", message: "transcell_patient_id is required" }, "Validation Error"));
            }
            let resp = await newService.getSingleSampleStatus(transcell_patient_id);
            return res.status(200).json(apiResponse.SUCCESS_RESP(resp, 'Third Party Sample Status Retrieved Successfully'));
        } catch (err) {
            next(err);
        }
    }

    async getAllSampleStatus(req: any, res: any, next: any) {
        try {
            let resp = await newService.getAllSampleStatus();
            return res.status(200).json(apiResponse.SUCCESS_RESP(resp, 'Third Party All Samples Status Retrieved Successfully'));
        } catch (err) {
            next(err);
        }
    }

    async getPdfReport(req: any, res: any, next: any) {
        try {
            const { transcell_patient_id } = req.query;
            if (!transcell_patient_id) {
                return res.status(400).json(apiResponse.FAILURE_RESP({}, { name: "Validation Error", message: "transcell_patient_id is required" }, "Validation Error"));
            }
            let resp = await newService.getPdfReport(transcell_patient_id);
            return res.status(200).json(apiResponse.SUCCESS_RESP(resp, 'Third Party PDF Report Retrieved Successfully'));
        } catch (err) {
            next(err);
        }
    }

    async postPatientInfo(req: any, res: any, next: any) {
        try {
            const { body } = req;
            let resp = await newService.postPatientInfo(body);
            return res.status(200).json(apiResponse.SUCCESS_RESP(resp, 'Third Party Patient Info Posted Successfully'));
        } catch (err) {
            next(err);
        }
    }

    async getCounsellingStatusSingle(req: any, res: any, next: any) {
        try {
            const { transcell_patient_id } = req.query;
            if (!transcell_patient_id) {
                return res.status(400).json(apiResponse.FAILURE_RESP({}, { name: "Validation Error", message: "transcell_patient_id is required" }, "Validation Error"));
            }
            let resp = await newService.getCounsellingStatusSingle(transcell_patient_id);
            return res.status(200).json(apiResponse.SUCCESS_RESP(resp, 'Third Party Counselling Status Retrieved Successfully'));
        } catch (err) {
            next(err);
        }
    }

    async getAllCounsellingStatus(req: any, res: any, next: any) {
        try {
            let resp = await newService.getAllCounsellingStatus();
            return res.status(200).json(apiResponse.SUCCESS_RESP(resp, 'Third Party All Counselling Status Retrieved Successfully'));
        } catch (err) {
            next(err);
        }
    }
}

export default Handler;

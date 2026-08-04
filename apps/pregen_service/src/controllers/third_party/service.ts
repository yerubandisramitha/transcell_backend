import axios from 'axios';
import { GlobalEnv } from '../../config/env';

class ThirdPartyService {
    async getSingleSampleStatus(patientId: string) {
        try {
            const url = `${GlobalEnv.THIRD_PARTY_API_URL}/sample/status?transcell_patient_id=${patientId}`;
            const response = await axios.get(url, { headers: { 'x-api-key': GlobalEnv.THIRD_PARTY_API_KEY } });
            return response.data;
        } catch (err) {
            console.log("Error in getSingleSampleStatus ====>>>", err);
            throw err;
        }
    }

    async getAllSampleStatus() {
        try {
            const url = `${GlobalEnv.THIRD_PARTY_API_URL}/samples/status`;
            const response = await axios.get(url, { headers: { 'x-api-key': GlobalEnv.THIRD_PARTY_API_KEY } });
            return response.data;
        } catch (err) {
            console.log("Error in getAllSampleStatus ====>>>", err);
            throw err;
        }
    }

    async getPdfReport(patientId: string) {
        try {
            const url = `${GlobalEnv.THIRD_PARTY_API_URL}/sample/report?transcell_patient_id=${patientId}`;
            const response = await axios.get(url, { headers: { 'x-api-key': GlobalEnv.THIRD_PARTY_API_KEY } });
            return response.data;
        } catch (err) {
            console.log("Error in getPdfReport ====>>>", err);
            throw err;
        }
    }

    async postPatientInfo(data: any) {
        try {
            const url = `${GlobalEnv.THIRD_PARTY_API_URL}/patient_info/`;
            const response = await axios.post(url, data, { headers: { 'x-api-key': GlobalEnv.THIRD_PARTY_API_KEY } });
            return response.data;
        } catch (err) {
            console.log("Error in postPatientInfo ====>>>", err);
            throw err;
        }
    }

    async getCounsellingStatusSingle(patientId: string) {
        try {
            const url = `${GlobalEnv.THIRD_PARTY_API_URL}/sample/counselling/status?transcell_patient_id=${patientId}`;
            const response = await axios.get(url, { headers: { 'x-api-key': GlobalEnv.THIRD_PARTY_API_KEY } });
            return response.data;
        } catch (err) {
            console.log("Error in getCounsellingStatusSingle ====>>>", err);
            throw err;
        }
    }

    async getAllCounsellingStatus() {
        try {
            const url = `${GlobalEnv.THIRD_PARTY_API_URL}/samples/counselling/status`;
            const response = await axios.get(url, { headers: { 'x-api-key': GlobalEnv.THIRD_PARTY_API_KEY } });
            return response.data;
        } catch (err) {
            console.log("Error in getAllCounsellingStatus ====>>>", err);
            throw err;
        }
    }
}

export default ThirdPartyService;

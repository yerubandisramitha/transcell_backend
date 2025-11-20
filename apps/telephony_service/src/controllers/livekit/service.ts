
import {ScellcareLead} from '@transcell-backend/shared-utils';
import {
    updateDocument,
} from '@transcell-backend/shared-utils';

class ScellcareLeadService {

    async updateLead(query: any, data: any) {
        try {
            console.log("Updating lead with data:", data);
            console.log("Query:", query);
            return await updateDocument(ScellcareLead, query, data);
        } catch (err) {
            console.log("Error ====>>>", err);
            throw err
        }
    }
}

export default ScellcareLeadService



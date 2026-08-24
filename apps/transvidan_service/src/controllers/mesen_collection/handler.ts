import Service from './service';
import { apiResponse, MesenCollection, JsonWebToken, User, TransvidhanHospital, getOne } from "@transcell-backend/shared-utils";
const jsonWebToken = new JsonWebToken();

const newService = new Service();

class Handler {
  async create(req: any, res: any, next: any) {
    try {
      let { body, headers } = req;
      let decoded = await jsonWebToken.verify((headers.authorization).split(" ")[1]);
      let decoded_role: any = (typeof decoded.role === 'string') ? decoded.role : decoded.role?.code;

      body.createdAt = new Date();
      body.created_by_id = decoded.ID;
      body.created_by_role = decoded_role;


      if (!body.cell_unique_id) {
        const now = new Date();
        const year = now.getFullYear();
        const month = String(now.getMonth() + 1).padStart(2, '0');
        const prefix = `C-${year}-${month}-`;
        // Escape special regex characters in prefix for MongoDB regex
        const escapedPrefix = prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        // Find all records with cell_unique_id matching the current year-month pattern
        // Allow any number of digits (not just 3) to handle overflow cases
        const allRecords = await MesenCollection.find(
          {
            cell_unique_id: {
              $regex: `^${escapedPrefix}\\d+$`,
              $options: ''
            }
          },
          { cell_unique_id: 1 }
        ).lean();
        // Extract the highest sequence number (can be any number of digits)
        let maxSeq = 0;
        for (const record of allRecords || []) {
          if (record.cell_unique_id && typeof record.cell_unique_id === 'string') {
            // Extract the sequence number from cell_unique_id (can be any number of digits)
            const seqStr = record.cell_unique_id.split('-').pop();
            if (seqStr && /^\d+$/.test(seqStr)) {
              const seqNum = parseInt(seqStr, 10);
              if (!isNaN(seqNum) && seqNum > maxSeq) {
                maxSeq = seqNum;
              }
            }
          }
        }
        // Generate next sequence number
        // If maxSeq < 1000, pad to 3 digits; otherwise use as-is (4+ digits)
        const nextSeqNum = maxSeq + 1;
        const nextSeq = nextSeqNum < 1000
          ? String(nextSeqNum).padStart(3, '0')
          : String(nextSeqNum);
        body.cell_unique_id = `${prefix}${nextSeq}`;
      }
      const resp = await newService.create(body);
      return res.status(200).json(apiResponse.SUCCESS_RESP(resp, 'Mesen Collection Created Successfully'));
    } catch (err) {
      next(err);
    }
  }

  async update(req: any, res: any, next: any) {
    try {
      const { body, params, headers } = req;
      let decoded = await jsonWebToken.verify((headers.authorization).split(" ")[1]);
      let user_id = decoded.ID;
      let user_role = (typeof decoded.role === 'string') ? decoded.role : decoded.role?.code;

      const query = { id: params?.id };
      const getRecord = await newService.get(query);
      if (getRecord) {
        body.updatedAt = new Date();
        const resp = await newService.update(query, body, user_id, user_role);
        return res.status(200).json(apiResponse.SUCCESS_RESP(resp, 'Mesen Collection Updated Successfully'));
      }
      return res.status(404).json(
        apiResponse.FAILURE_RESP({}, { name: 'Record Not Found Error', message: 'Record Not Found' }, 'Record Not Found')
      );
    } catch (err) {
      next(err);
    }
  }

  async delete(req: any, res: any, next: any) {
    try {
      const { params } = req;
      const query = { id: params?.id };
      const resp = await newService.delete(query);
      return res.status(200).json(apiResponse.SUCCESS_RESP(resp, 'Mesen Collection Deleted Successfully'));
    } catch (err) {
      next(err);
    }
  }

  async get(req: any, res: any, next: any) {
    try {
      const { params } = req;
      const query = { id: params?.id };
      const resp = await newService.get(query);
      if (resp) {
        return res.status(200).json(apiResponse.SUCCESS_RESP(resp, 'Mesen Collection Retrieved Successfully'));
      }
      return res.status(404).json(
        apiResponse.FAILURE_RESP({}, { name: 'Record Not Found Error', message: 'Record Not Found' }, 'Record Not Found')
      );
    } catch (err) {
      next(err);
    }
  }

  async list(req: any, res: any, next: any) {
    try {
      const { query, headers } = req;
      const filterQuery: any = {};
      
      let decoded = await jsonWebToken.verify((headers.authorization).split(" ")[1]);
      let decoded_role: any = (typeof decoded.role === 'string') ? decoded.role : decoded.role?.code;

      if (decoded_role !== 'ADMIN' && decoded_role !== 'MASTER' && decoded_role !== 'TRANSVIDAN_TECHNICAL') {
          // If it's transvidhan hospital (or any other restricted role), filter by created_by_id
          filterQuery.created_by_id = decoded.ID;
      }

      if (query?.search) {
        filterQuery.$or = [
          { "patient_name": { $regex: query.search, $options: "i" } },
          { "recipient_name": { $regex: query.search, $options: "i" } },
          { "recipient_contact": { $regex: query.search, $options: "i" } },
          { "contact_number": { $regex: query.search, $options: "i" } }
        ]
        delete query?.search
      }
      const sort = { createdAt: -1 };
      const per_page = parseInt(query?.per_page) || -1;
      const page_no = parseInt(query?.page_no) || 1;
      const resp = await newService.list(filterQuery, per_page, page_no, sort);
      
      for(let i = 0; i < resp?.resp?.length; i++) {
          let lead_record = resp?.resp[i]

          if(lead_record?.created_by_id) {
              if (lead_record.created_by_role === 'TRANSVIDHAN_HOSPITAL' || lead_record.created_by_role === 'transvidhan hospital') {
                  const hospital_record: any = await getOne(TransvidhanHospital, { id: lead_record?.created_by_id });
                  if (hospital_record && resp && resp.resp && resp.resp[i]) {
                      resp.resp[i].created_by_name = hospital_record.hospital_name;
                  }
              } else {
                  const user_record: any = await getOne(User, { id:  lead_record?.created_by_id });
                  if (user_record && resp && resp.resp && resp.resp[i]) {
                      resp.resp[i].created_by_name = user_record.first_name + ' ' + user_record.last_name;
                  }
              }
          }
      }

      return res
        .status(200)
        .json(apiResponse.SUCCESS_RESP_WITH_PAGINATION(resp?.pagination, resp?.resp, 'Mesen Collections Retrieved Successfully'));
    } catch (err) {
      next(err);
    }
  }
}

export default Handler;

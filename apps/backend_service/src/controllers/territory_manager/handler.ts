import Service from "./service";
import { apiResponse, JsonWebToken, TerritoryManager } from "@transcell-backend/shared-utils";
import { createTerritoryManagerSchema, updateTerritoryManagerSchema } from "./validation";

const newService = new Service();
const jsonWebToken = new JsonWebToken();

class Handler {
  async create(req: any, res: any, next: any) {
    try {
      const { body, headers } = req;
      
      const decoded = await jsonWebToken.verify((headers.authorization).split(" ")[1]);
      const validatedData = createTerritoryManagerSchema.parse(body);

      if (!validatedData.unique_id) {
          const now = new Date();
          const year = now.getFullYear();
          const month = String(now.getMonth() + 1).padStart(2, '0');
          const prefix = `TM-${year}-${month}-`;         
          
          const escapedPrefix = prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');                  
          
          const allRecords = await TerritoryManager.find(
              { 
                  unique_id: { 
                      $regex: `^${escapedPrefix}\\d+$`,
                      $options: ''
                  }
              },
              { unique_id: 1 }
          ).lean();   
          
          let maxSeq = 0;
          for (const record of allRecords || []) {
              if (record.unique_id && typeof record.unique_id === 'string') {
                  const seqStr = record.unique_id.split('-').pop();
                  if (seqStr && /^\d+$/.test(seqStr)) {
                      const seqNum = parseInt(seqStr, 10);
                      if (!isNaN(seqNum) && seqNum > maxSeq) {
                          maxSeq = seqNum;
                      }
                  }
              }
          }                 
          
          const nextSeqNum = maxSeq + 1;
          const nextSeq = nextSeqNum < 1000 
              ? String(nextSeqNum).padStart(3, '0') 
              : String(nextSeqNum);
          validatedData.unique_id = `${prefix}${nextSeq}`;
      }
      
      const dataToSave = {
        ...validatedData,
        is_active: true,
        created_by_id: decoded.ID,
        createdAt: new Date()
      };
      
      const resp = await newService.create(dataToSave);
      return res.status(200).json(apiResponse.SUCCESS_RESP(resp, 'Territory Manager Created Successfully'));
    } catch (err: any) {
      if (err.name === 'ZodError' && err.errors) {
        return res.status(400).json(apiResponse.FAILURE_RESP({}, {
          name: "Validation Error",
          message: err.errors.map((e: any) => e.message).join(', ')
        }, "Validation Failed"));
      }
      next(err);
    }
  }

  async update(req: any, res: any, next: any) {
    try {
      const { body, params, headers } = req;
      const decoded = await jsonWebToken.verify((headers.authorization).split(" ")[1]);
      const validatedData = updateTerritoryManagerSchema.parse(body);
      
      const dataToUpdate = {
        ...validatedData,
        updatedAt: new Date()
      };
      
      const query = { 
        id: parseInt(params?.id),
        created_by_id: decoded.ID
      };
      const resp = await newService.update(query, dataToUpdate);
      
      if (!resp) {
        return res.status(404).json(apiResponse.FAILURE_RESP({}, {
          name: "Record Not Found",
          message: "Territory Manager not found"
        }, "Territory Manager Not Found"));
      }
      
      return res.status(200).json(apiResponse.SUCCESS_RESP(resp, 'Territory Manager Updated Successfully'));
    } catch (err: any) {
      if (err.name === 'ZodError' && err.errors) {
        return res.status(400).json(apiResponse.FAILURE_RESP({}, {
          name: "Validation Error",
          message: err.errors.map((e: any) => e.message).join(', ')
        }, "Validation Failed"));
      }
      next(err);
    }
  }

  async delete(req: any, res: any, next: any) {
    try {
      const { params, headers } = req;
      const decoded = await jsonWebToken.verify((headers.authorization).split(" ")[1]);
      
      const query = { 
        id: parseInt(params?.id),
        created_by_id: decoded.ID
      };
      
      const resp = await newService.delete(query);
      
      if (!resp) {
        return res.status(404).json(apiResponse.FAILURE_RESP({}, {
          name: "Record Not Found",
          message: "Territory Manager not found"
        }, "Territory Manager Not Found"));
      }
      
      return res.status(200).json(apiResponse.SUCCESS_RESP(resp, 'Territory Manager Deleted Successfully'));
    } catch (err) {
      next(err);
    }
  }

  async get(req: any, res: any, next: any) {
    try {
      const { params, headers } = req;
      const decoded = await jsonWebToken.verify((headers.authorization).split(" ")[1]);
      
      const query = { 
        id: parseInt(params?.id),
        created_by_id: decoded.ID
      };
      
      const resp = await newService.get(query);
      
      if (resp) {
        return res.status(200).json(apiResponse.SUCCESS_RESP(resp, "Territory Manager Retrieved Successfully"));
      } else {
        return res.status(404).json(apiResponse.FAILURE_RESP({}, {
          name: "Record Not Found Error",
          message: "Territory Manager Not Found"
        }, "Territory Manager Not Found"));
      }
    } catch (err) {
      next(err);
    }
  }

  async list(req: any, res: any, next: any) {
    try {
      const { query } = req;
      
      const filterQuery: any = {};
      
      if (!(typeof query?.is_active === 'undefined')) {
        filterQuery.is_active = query?.is_active === 'true';
      }
      
      if (query?.name) {
        filterQuery.name = { $regex: query.name, $options: 'i' };
      }
      
      if (query?.email) {
        filterQuery.email = { $regex: query.email, $options: 'i' };
      }

      if (query?.unique_id) {
        filterQuery.unique_id = { $regex: query.unique_id, $options: 'i' };
      }
      
      const sort = { createdAt: -1 };
      const per_page = parseInt(query?.per_page) || 10;
      let page_no = 1;
      
      if ((!(typeof query?.page_no === 'undefined')) && parseInt(query?.page_no) !== 0) {
        page_no = parseInt(query?.page_no);
      }
      
      const resp = await newService.list(filterQuery, per_page, page_no, sort);
      
      return res.status(200).json(
        apiResponse.SUCCESS_RESP_WITH_PAGINATION(
          resp?.pagination,
          resp?.resp,
          "Territory Managers Retrieved Successfully"
        )
      );
    } catch (err) {
      next(err);
    }
  }
}

export default Handler;

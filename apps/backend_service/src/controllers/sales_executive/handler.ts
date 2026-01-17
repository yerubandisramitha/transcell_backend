import Service from "./service";
import { apiResponse, JsonWebToken } from "@transcell-backend/shared-utils";
import { createSalesExecutiveSchema, updateSalesExecutiveSchema } from "./validation";

const newService = new Service();
const jsonWebToken = new JsonWebToken();

class Handler {
  async create(req: any, res: any, next: any) {
    try {
      const { body, headers } = req;
      
      // Verify JWT token and extract user ID
      const decoded = await jsonWebToken.verify((headers.authorization).split(" ")[1]);
      
      // Validate request body
      const validatedData = createSalesExecutiveSchema.parse(body);
      
      const dataToSave = {
        ...validatedData,
        is_active: true,
        created_by_id: decoded.ID,
        createdAt: new Date()
      };
      
      const resp = await newService.create(dataToSave);
      
      return res.status(200).json(apiResponse.SUCCESS_RESP(resp, 'Sales Executive Created Successfully'));
    } catch (err: any) {
      console.error("Create error:", err);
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
      const { body, params } = req;
      
      // Verify JWT token and extract user ID
      // const decoded = await jsonWebToken.verify((headers.authorization).split(" ")[1]);
      
      // Validate request body
      const validatedData = updateSalesExecutiveSchema.parse(body);
      
      const dataToUpdate = {
        ...validatedData,
        updatedAt: new Date()
      };
      
      // Filter by ID and created_by_id to ensure users can only update their own records
      const query = { 
        id: parseInt(params?.id)
      };
      const resp = await newService.update(query, dataToUpdate);
      
      if (!resp) {
        return res.status(404).json(apiResponse.FAILURE_RESP({}, {
          name: "Record Not Found",
          message: "Sales Executive not found"
        }, "Sales Executive Not Found"));
      }
      
      return res.status(200).json(apiResponse.SUCCESS_RESP(resp, 'Sales Executive Updated Successfully'));
    } catch (err: any) {
      console.error("Update error:", err);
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
      
      // Verify JWT token and extract user ID
      const decoded = await jsonWebToken.verify((headers.authorization).split(" ")[1]);
      
      // Filter by ID and created_by_id to ensure users can only delete their own records
      const query = { 
        id: parseInt(params?.id),
        created_by_id: decoded.ID
      };
      
      const resp = await newService.delete(query);
      
      if (!resp) {
        return res.status(404).json(apiResponse.FAILURE_RESP({}, {
          name: "Record Not Found",
          message: "Sales Executive not found"
        }, "Sales Executive Not Found"));
      }
      
      return res.status(200).json(apiResponse.SUCCESS_RESP(resp, 'Sales Executive Deleted Successfully'));
    } catch (err) {
      next(err);
    }
  }

  async get(req: any, res: any, next: any) {
    try {
      const { params } = req;
      
      // Verify JWT token and extract user ID
      // const decoded = await jsonWebToken.verify((headers.authorization).split(" ")[1]);
      
      // Filter by ID and created_by_id to ensure users can only view their own records
      const query = { 
        id: parseInt(params?.id),
        // created_by_id: decoded.ID
      };
      
      const resp = await newService.get(query);
      
      if (resp) {
        return res.status(200).json(apiResponse.SUCCESS_RESP(resp, "Sales Executive Retrieved Successfully"));
      } else {
        return res.status(404).json(apiResponse.FAILURE_RESP({}, {
          name: "Record Not Found Error",
          message: "Sales Executive Not Found"
        }, "Sales Executive Not Found"));
      }
    } catch (err) {
      next(err);
    }
  }

    async getUser(req: any, res: any, next: any) {
    try {
      const { params } = req;
    
      const query = { 
        id: parseInt(params?.id),
      };

      let resp: any = [];
      
      const userRecord:any = await newService.getUser(query);

      const userRoleCode = userRecord?.role?.code;
      if (userRoleCode === 'SALES_EXECUTIVE') {
          resp = userRecord
      }else{
          resp = await newService.get(query);
      }
      
      if (resp) {
        return res.status(200).json(apiResponse.SUCCESS_RESP(resp, "Sales Executive Retrieved Successfully"));
      } else {
        return res.status(404).json(apiResponse.FAILURE_RESP({}, {
          name: "Record Not Found Error",
          message: "Sales Executive Not Found"
        }, "Sales Executive Not Found"));
      }
    } catch (err) {
      next(err);
    }
  }

  async list(req: any, res: any, next: any) {
    try {
      // const { query, headers } = req;
      const { query } = req;
      
      // Verify JWT token and extract user ID
      // const decoded = await jsonWebToken.verify((headers.authorization).split(" ")[1]);
      
      const filterQuery: any = {
        // created_by_id: decoded.ID // Only show user's own records
      };
      
      if (!(typeof query?.is_active === 'undefined')) {
        filterQuery.is_active = query?.is_active === 'true';
      }
      
      if (query?.full_name) {
        filterQuery.full_name = { $regex: query.full_name, $options: 'i' };
      }
      
      if (query?.chp_code) {
        filterQuery.chp_code = { $regex: query.chp_code, $options: 'i' };
      }
      
      if (query?.territory) {
        filterQuery.territory = { $regex: query.territory, $options: 'i' };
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
          "Sales Executives Retrieved Successfully"
        )
      );
    } catch (err) {
      next(err);
    }
  }
}

export default Handler;

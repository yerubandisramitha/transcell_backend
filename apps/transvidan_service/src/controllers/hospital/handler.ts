import Service from "./service";
import { apiResponse, JsonWebToken } from "@transcell-backend/shared-utils";
import { createHospitalSchema, updateHospitalSchema } from "./validation";

const newService = new Service();
const jsonWebToken = new JsonWebToken();

class Handler {
  async create(req: any, res: any, next: any) {
    try {
      console.log("got here",req.body);
      const { body, headers } = req;
      
      // Verify JWT token and extract user ID
      const decoded = await jsonWebToken.verify((headers.authorization).split(" ")[1]);
      
      // Validate request body
      const validatedData = createHospitalSchema.parse(body);
      console.log("validatedData",validatedData);
      const dataToSave = {
        ...validatedData,
        is_active: true,
        created_by_id: decoded.ID,
        createdAt: new Date()
      };
      
      const resp = await newService.create(dataToSave);
      
      return res.status(200).json(apiResponse.SUCCESS_RESP(resp, 'Hospital Created Successfully'));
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
      const { body, params, headers } = req;
      
      // Verify JWT token and extract user ID
      const decoded = await jsonWebToken.verify((headers.authorization).split(" ")[1]);
      
      // Validate request body
      const validatedData = updateHospitalSchema.parse(body);
      
      const dataToUpdate = {
        ...validatedData,
        updatedAt: new Date()
      };
      
      // Filter by ID and created_by_id to ensure users can only update their own records
      const query = { 
        id: parseInt(params?.id),
        created_by_id: decoded.ID
      };
      const resp = await newService.update(query, dataToUpdate);
      
      if (!resp) {
        return res.status(404).json(apiResponse.FAILURE_RESP({}, {
          name: "Record Not Found",
          message: "Hospital not found"
        }, "Hospital Not Found"));
      }
      
      return res.status(200).json(apiResponse.SUCCESS_RESP(resp, 'Hospital Updated Successfully'));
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
          message: "Hospital not found"
        }, "Hospital Not Found"));
      }
      
      return res.status(200).json(apiResponse.SUCCESS_RESP(resp, 'Hospital Deleted Successfully'));
    } catch (err) {
      next(err);
    }
  }

  async get(req: any, res: any, next: any) {
    try {
      const { params, headers } = req;
      
      // Verify JWT token and extract user ID
      const decoded = await jsonWebToken.verify((headers.authorization).split(" ")[1]);
      
      // Filter by ID and created_by_id to ensure users can only view their own records
      const query = { 
        id: parseInt(params?.id),
        created_by_id: decoded.ID
      };
      
      const resp = await newService.get(query);
      
      if (resp) {
        return res.status(200).json(apiResponse.SUCCESS_RESP(resp, "Hospital Retrieved Successfully"));
      } else {
        return res.status(404).json(apiResponse.FAILURE_RESP({}, {
          name: "Record Not Found Error",
          message: "Hospital Not Found"
        }, "Hospital Not Found"));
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
      
      if (query?.hospital_name) {
        filterQuery.hospital_name = { $regex: query.hospital_name, $options: 'i' };
      }
      
      if (query?.departments) {
        filterQuery.departments = { $regex: query.departments, $options: 'i' };
      }
      
      const sort = { createdAt: -1 };
      const per_page = parseInt(query?.per_page) || 10;
      let page_no = 1;
      
      if ((!(typeof query?.page_no === 'undefined')) && parseInt(query?.page_no) !== 0) {
        page_no = parseInt(query?.page_no);
      }

      console.log("filterQuery",filterQuery,"per_page",per_page,"page_no",page_no);
      
      const resp = await newService.list(filterQuery, per_page, page_no, sort);
      
      return res.status(200).json(
        apiResponse.SUCCESS_RESP_WITH_PAGINATION(
          resp?.pagination,
          resp?.resp,
          "Hospitals Retrieved Successfully"
        )
      );
    } catch (err) {
      next(err);
    }
  }
}

export default Handler;

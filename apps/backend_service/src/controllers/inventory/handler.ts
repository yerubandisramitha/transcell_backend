import Service from "./service";
import { apiResponse, JsonWebToken } from "@transcell-backend/shared-utils";
import { createInventorySchema, updateInventorySchema } from "./validation";

const newService = new Service();
const jsonWebToken = new JsonWebToken();

class Handler {
  async create(req: any, res: any, next: any) {
    try {
      const { body, headers } = req;
      
      // Verify JWT token and extract user ID
      const decoded = await jsonWebToken.verify((headers.authorization).split(" ")[1]);
      
      // Validate request body
      const validatedData = createInventorySchema.parse(body);
      
      const dataToSave = {
        ...validatedData,
        is_active: true,
        created_by_id: decoded.ID,
        createdAt: new Date()
      };
      
      const resp = await newService.create(dataToSave);
      
      return res.status(200).json(apiResponse.SUCCESS_RESP(resp, 'Inventory Created Successfully'));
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
      const validatedData = updateInventorySchema.parse(body);
      
      let query: any = { id: params.id };
      
      // Role-based filtering
      const userRole = typeof decoded.role === 'string' ? decoded.role : decoded.role?.code || '';
      if (userRole !== 'ADMIN' && userRole !== 'MASTER') {
        // For other roles, filter by created_by_id and role
        query.created_by_id = decoded.ID;
        query.role = userRole;
      }
      
      const dataToUpdate = {
        ...validatedData,
        updated_by_id: decoded.ID,
        updatedAt: new Date()
      };
      
      const resp = await newService.update(query, dataToUpdate);
      
      if (!resp) {
        return res.status(404).json(apiResponse.FAILURE_RESP({}, 'Inventory not found', 'Not Found'));
      }
      
      return res.status(200).json(apiResponse.SUCCESS_RESP(resp, 'Inventory Updated Successfully'));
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
      
      // Verify JWT token and extract user info
      const decoded = await jsonWebToken.verify((headers.authorization).split(" ")[1]);
      
      let query: any = { id: params.id };
      
      // Role-based filtering
      const userRole = typeof decoded.role === 'string' ? decoded.role : decoded.role?.code || '';
      if (userRole !== 'ADMIN' && userRole !== 'MASTER') {
        // For other roles, filter by created_by_id and role
        query.created_by_id = decoded.ID;
        query.role = userRole;
      }
      
      const resp = await newService.delete(query);
      
      if (!resp) {
        return res.status(404).json(apiResponse.FAILURE_RESP({}, 'Inventory not found', 'Not Found'));
      }
      
      return res.status(200).json(apiResponse.SUCCESS_RESP(resp, 'Inventory Deleted Successfully'));
    } catch (err: any) {
      console.error("Delete error:", err);
      next(err);
    }
  }

  async get(req: any, res: any, next: any) {
    try {
      const { params, headers } = req;
      
      // Verify JWT token and extract user info
      const decoded = await jsonWebToken.verify((headers.authorization).split(" ")[1]);
      
      let query: any = { id: params.id };
      
      // Role-based filtering
      const userRole = typeof decoded.role === 'string' ? decoded.role : decoded.role?.code || '';
      if (userRole !== 'ADMIN' && userRole !== 'MASTER') {
        // For other roles, filter by created_by_id and role
        query.created_by_id = decoded.ID;
        query.role = userRole;
      }
      
      const resp = await newService.get(query);
      
      if (!resp) {
        return res.status(404).json(apiResponse.FAILURE_RESP({}, 'Inventory not found', 'Not Found'));
      }
      
      return res.status(200).json(apiResponse.SUCCESS_RESP(resp, 'Inventory Retrieved Successfully'));
    } catch (err: any) {
      console.error("Get error:", err);
      next(err);
    }
  }

  async list(req: any, res: any, next: any) {
    try {
      const { query, headers } = req;
      
      // Verify JWT token and extract user info
      const decoded = await jsonWebToken.verify((headers.authorization).split(" ")[1]);
      
      const {
        per_page = 10,
        page_no = 1,
        sort = { createdAt: -1 },
        search,
        is_active
      } = query;

      let filterQuery: any = {};
      
      // Role-based filtering
      const userRole = typeof decoded.role === 'string' ? decoded.role : decoded.role?.code || '';
      if (userRole !== 'ADMIN' && userRole !== 'MASTER') {
        // For other roles, filter by created_by_id and role
        filterQuery.created_by_id = decoded.ID;
        filterQuery.role = userRole;
      }
      
      if (search) {
        filterQuery.$or = [
          { name: { $regex: search, $options: 'i' } },
          { email: { $regex: search, $options: 'i' } },
          { mobile: { $regex: search, $options: 'i' } },
          { role: { $regex: search, $options: 'i' } }
        ];
      }
      
      if (is_active !== undefined) {
        filterQuery.is_active = is_active === 'true';
      }

      const resp = await newService.list(filterQuery, parseInt(per_page), parseInt(page_no), sort);
      
      return res.status(200).json(apiResponse.SUCCESS_RESP(resp, 'Inventory List Retrieved Successfully'));
    } catch (err: any) {
      console.error("List error:", err);
      next(err);
    }
  }
}

export default Handler;

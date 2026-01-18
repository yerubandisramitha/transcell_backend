import Service from "./service";
import { apiResponse, JsonWebToken } from "@transcell-backend/shared-utils";
import { createUserServerSettingsSchema, updateUserServerSettingsSchema } from "./validation";

const newService = new Service();
const jsonWebToken = new JsonWebToken();

class Handler {
  async create(req: any, res: any, next: any) {
    try {
      const { body, headers } = req;
      
      // Verify JWT token and extract user ID
      const decoded = await jsonWebToken.verify((headers.authorization).split(" ")[1]);
      
      // Validate request body
      const validatedData = createUserServerSettingsSchema.parse(body);
      
      const dataToSave = {
        ...validatedData,
        is_active: true,
        created_by_id: decoded.ID,
        createdAt: new Date()
      };
      
      const resp = await newService.create(dataToSave);
      
      return res.status(200).json(apiResponse.SUCCESS_RESP(resp, 'User Server Settings Created Successfully'));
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
      const validatedData = updateUserServerSettingsSchema.parse(body);
      
      let query: any = { id: params.id };
      
      // Role-based filtering
      const userRole = typeof decoded.role === 'string' ? decoded.role : decoded.role?.code || '';
      if (userRole !== 'ADMIN' && userRole !== 'MASTER') {
        // For other roles, filter by created_by_id
        query.created_by_id = decoded.ID;
      }
      
      const dataToUpdate = {
        ...validatedData,
        updated_by_id: decoded.ID,
        updatedAt: new Date()
      };
      
      const resp = await newService.update(query, dataToUpdate);
      
      if (!resp) {
        return res.status(404).json(apiResponse.FAILURE_RESP({}, 'User Server Settings not found', 'Not Found'));
      }
      
      return res.status(200).json(apiResponse.SUCCESS_RESP(resp, 'User Server Settings Updated Successfully'));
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

  async upsert(req: any, res: any, next: any) {
    try {
      const { body, headers } = req;
      
      // Verify JWT token and extract user ID
      const decoded = await jsonWebToken.verify((headers.authorization).split(" ")[1]);
      
      // Validate request body
      const validatedData = updateUserServerSettingsSchema.parse(body);
      
      let query: any = {};
      
      // Role-based filtering for upsert
      const userRole = typeof decoded.role === 'string' ? decoded.role : decoded.role?.code || '';
      if (userRole !== 'ADMIN' && userRole !== 'MASTER') {
        // For other roles, filter by created_by_id
        query.created_by_id = decoded.ID;
      }
      
      // Add code or id to query if provided
      if (body.id) {
        query.id = body.id;
      } else if (body.code) {
        query.code = body.code;
      }
      
      const dataToUpsert = {
        ...validatedData,
        updated_by_id: decoded.ID,
        updatedAt: new Date()
      };
      
      const resp = await newService.upsert(query, dataToUpsert);
      
      return res.status(200).json(apiResponse.SUCCESS_RESP(resp, 'User Server Settings Upserted Successfully'));
    } catch (err: any) {
      console.error("Upsert error:", err);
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
      
      const filterQuery = {
        id: parseInt(params.id),
        created_by_id: decoded.ID,
        role: typeof decoded.role === 'string' ? decoded.role : decoded.role?.code || ''
      };

      // Apply role-based filtering for non-admin/master users
      const userRole = typeof decoded.role === 'string' ? decoded.role : decoded.role?.code || '';
      if (userRole !== 'ADMIN' && userRole !== 'MASTER') {
        filterQuery.created_by_id = decoded.ID;
        filterQuery.role = userRole;
      }

      const resp = await newService.delete(filterQuery);
      return res.status(200).json(apiResponse.SUCCESS_RESP(resp, 'User Server Settings Deleted Successfully'));
    } catch (error: any) {
      next(error);
    }
  }

  async activation(req: any, res: any, next: any) {
    try {
      const { body, params } = req;
      // const decoded = await jsonWebToken.verify((headers.authorization).split(" ")[1]);
      
      // First, deactivate all providers of the same setting_type
      let deactivateQuery: any = {
        setting_type: body.setting_type || "PAYMENT_GATEWAY"
      };
      
      // // Apply role-based filtering for non-admin/master users
      // const userRole = typeof decoded.role === 'string' ? decoded.role : decoded.role?.code || '';
      // if (userRole !== 'ADMIN' && userRole !== 'MASTER') {
      //   deactivateQuery.created_by_id = decoded.ID;
      //   deactivateQuery.role = userRole;
      // }
      
      const deactivateUpdateBody = {
        is_active: false,
        status: "DEACTIVATED"
      };
      
      await newService.updateMany(deactivateQuery, deactivateUpdateBody);
      
      // Then activate the selected provider
      let activateQuery: any = {
        id: parseInt(params.id)
      };
      
      // Apply role-based filtering for the activation as well
      // if (userRole !== 'ADMIN' && userRole !== 'MASTER') {
      //   activateQuery.created_by_id = decoded.ID;
      //   activateQuery.role = userRole;
      // }
      
      const activateUpdateBody = {
        is_active: true,
        status: "ACTIVATED"
      };
      
      const resp = await newService.update(activateQuery, activateUpdateBody);
      
      return res.status(200).json(apiResponse.SUCCESS_RESP(resp, 'Payment Provider Activated Successfully'));
    } catch (error: any) {
      next(error);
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
        // For other roles, filter by created_by_id
        query.created_by_id = decoded.ID;
      }
      
      const resp = await newService.get(query);
      
      if (!resp) {
        return res.status(404).json(apiResponse.FAILURE_RESP({}, 'User Server Settings not found', 'Not Found'));
      }
      
      return res.status(200).json(apiResponse.SUCCESS_RESP(resp, 'User Server Settings Retrieved Successfully'));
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
        is_active,
        code
      } = query;

      let filterQuery: any = {};
      let and_conditions = []
      
      // Role-based filtering
      const userRole = typeof decoded.role === 'string' ? decoded.role : decoded.role?.code || '';
      if (userRole !== 'ADMIN' && userRole !== 'MASTER') {
        // For other roles, filter by created_by_id
        filterQuery.created_by_id = decoded.ID;
      }
      
      if (search) {
        filterQuery.$or = [
          { name: { $regex: search, $options: 'i' } },
          { code: { $regex: search, $options: 'i' } },
          { description: { $regex: search, $options: 'i' } },
          { status: { $regex: search, $options: 'i' } }
        ];
      }
      
      if (is_active !== undefined) {
        filterQuery.is_active = is_active === 'true';
      }

      if (code) {
        filterQuery.code = { $regex: code, $options: 'i' };
      }

     

        if (!(typeof query?.setting_type === 'undefined' || query?.setting_type == "")) {
                and_conditions.push({"setting_type.lookup_code":query?.setting_type})
        }

        if (and_conditions.length > 0) {
              filterQuery = {
                  "$and": and_conditions,
              }
        }


      const resp = await newService.list(filterQuery, parseInt(per_page), parseInt(page_no), sort);
      
      return res.status(200).json(apiResponse.SUCCESS_RESP(resp, 'User Server Settings List Retrieved Successfully'));
    } catch (err: any) {
      console.error("List error:", err);
      next(err);
    }
  }

  async getByCode(req: any, res: any, next: any) {
    try {
      const { params, headers } = req;
      
      // Verify JWT token and extract user info
      const decoded = await jsonWebToken.verify((headers.authorization).split(" ")[1]);
      
      let query: any = { code: params.code };
      
      // Role-based filtering
      const userRole = typeof decoded.role === 'string' ? decoded.role : decoded.role?.code || '';
      if (userRole !== 'ADMIN' && userRole !== 'MASTER') {
        // For other roles, filter by created_by_id
        query.created_by_id = decoded.ID;
      }
      
      const resp = await newService.get(query);
      
      if (!resp) {
        return res.status(404).json(apiResponse.FAILURE_RESP({}, 'User Server Settings not found', 'Not Found'));
      }
      
      return res.status(200).json(apiResponse.SUCCESS_RESP(resp, 'User Server Settings Retrieved Successfully'));
    } catch (err: any) {
      console.error("Get by code error:", err);
      next(err);
    }
  }
}

export default Handler;

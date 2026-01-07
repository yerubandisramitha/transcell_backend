import { UserServerSettings } from "@transcell-backend/shared-utils";

class Service {
  async create(data: any) {
    try {
      const userServerSettings = new UserServerSettings(data);
      return await userServerSettings.save();
    } catch (error) {
      throw error;
    }
  }

  async update(query: any, data: any) {
    try {
      return await UserServerSettings.findOneAndUpdate(query, data, { new: true });
    } catch (error) {
      throw error;
    }
  }

  async upsert(query: any, data: any) {
    try {
      return await UserServerSettings.findOneAndUpdate(query, data, { 
        new: true, 
        upsert: true,
        runValidators: true
      });
    } catch (error) {
      throw error;
    }
  }

  async delete(query: any) {
    try {
      return await UserServerSettings.deleteOne(query);
    } catch (error) {
      throw error;
    }
  }

  async updateMany(query: any, updateBody: any) {
    try {
      return await UserServerSettings.updateMany(query, updateBody);
    } catch (error) {
      throw error;
    }
  }

  async get(query: any) {
    try {
      return await UserServerSettings.findOne(query);
    } catch (error) {
      throw error;
    }
  }

  async list(query: any, per_page: number, page_no: number, sort: any) {
    try {
      const options = {
        page: page_no,
        limit: per_page,
        sort: sort,
      };

      //@ts-ignore
      const result = await UserServerSettings.paginate(query, options);
      
      return {
        resp: result.docs,
        pagination: {
          totalDocs: result.totalDocs,
          totalPages: result.totalPages,
          page: result.page,
          limit: result.limit,
          hasNextPage: result.hasNextPage,
          hasPrevPage: result.hasPrevPage,
          prevPage: result.prevPage,
          nextPage: result.nextPage,
        }
      };
    } catch (error) {
      throw error;
    }
  }
}

export default Service;

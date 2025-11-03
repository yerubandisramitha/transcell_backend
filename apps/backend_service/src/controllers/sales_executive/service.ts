import { SalesExecutive } from "@transcell-backend/shared-utils";

class Service {
  async create(data: any) {
    try {
      const salesExecutive = new SalesExecutive(data);
      return await salesExecutive.save();
    } catch (error) {
      throw error;
    }
  }

  async update(query: any, data: any) {
    try {
      return await SalesExecutive.findOneAndUpdate(query, data, { new: true });
    } catch (error) {
      throw error;
    }
  }

  async delete(query: any) {
    try {
      return await SalesExecutive.findOneAndUpdate(query, { is_active: false }, { new: true });
    } catch (error) {
      throw error;
    }
  }

  async get(query: any) {
    try {
      return await SalesExecutive.findOne(query);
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
      const result = await SalesExecutive.paginate(query, options);
      
      return {
        resp: result.docs,
        pagination: {
          total: result.totalDocs,
          page: result.page,
          limit: result.limit,
          totalPages: result.totalPages,
          hasNextPage: result.hasNextPage,
          hasPrevPage: result.hasPrevPage,
        },
      };
    } catch (error) {
      throw error;
    }
  }
}

export default Service;

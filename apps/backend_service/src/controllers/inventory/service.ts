import { Inventory } from "@transcell-backend/shared-utils";

class Service {
  async create(data: any) {
    try {
      const inventory = new Inventory(data);
      return await inventory.save();
    } catch (error) {
      throw error;
    }
  }

  async update(query: any, data: any) {
    try {
      return await Inventory.findOneAndUpdate(query, data, { new: true });
    } catch (error) {
      throw error;
    }
  }

  async delete(query: any) {
    try {
      return await Inventory.findOneAndUpdate(query, { is_active: false }, { new: true });
    } catch (error) {
      throw error;
    }
  }

  async get(query: any) {
    try {
      return await Inventory.findOne(query);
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
      const result = await Inventory.paginate(query, options);
      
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

import { SalesExecutive,User } from "@transcell-backend/shared-utils";
import {
    getOne,
    listDocuments,
    getPagination
} from '@transcell-backend/shared-utils';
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

  async getUser(query: any) {
      try {
          return await getOne(User, query);
      } catch (err) {
          console.log("Error ====>>>", err);
          throw err
      }
  }

  async list(query: any, per_page: number, page_no: number, sort: any) {
    try {     
      let pagination = await getPagination(SalesExecutive, query, per_page, page_no)
      let projection: any = "-__v -_id"
      let resp = await listDocuments(SalesExecutive, query, per_page, page_no, sort, projection);
      return { resp, pagination }
    } catch (error) {
      throw error;
    }
  }
}

export default Service;

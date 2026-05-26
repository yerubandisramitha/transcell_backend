import { TerritoryManager } from "@transcell-backend/shared-utils";
import {
    listDocuments,
    getPagination
} from '@transcell-backend/shared-utils';

class Service {
  async create(data: any) {
    try {
      const territoryManager = new TerritoryManager(data);
      return await territoryManager.save();
    } catch (error) {
      throw error;
    }
  }

  async update(query: any, data: any) {
    try {
      return await TerritoryManager.findOneAndUpdate(query, data, { new: true });
    } catch (error) {
      throw error;
    }
  }

  async delete(query: any) {
    try {
      return await TerritoryManager.findOneAndUpdate(query, { is_active: false }, { new: true });
    } catch (error) {
      throw error;
    }
  }

  async get(query: any) {
    try {
      return await TerritoryManager.findOne(query);
    } catch (error) {
      throw error;
    }
  }

  async list(query: any, per_page: number, page_no: number, sort: any) {
    try {
      let pagination = await getPagination(TerritoryManager, query, per_page, page_no)
      let projection: any = "-__v -_id"
      let resp = await listDocuments(TerritoryManager, query, per_page, page_no, sort, projection);
      return { resp, pagination }
    } catch (error) {
      throw error;
    }
  }
}

export default Service;

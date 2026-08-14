import { TransvidhanHospital } from "@transcell-backend/shared-utils";
import {
    listDocuments,
    getPagination
} from '@transcell-backend/shared-utils';
class Service {
  async create(data: any) {
    try {
      const hospital = new TransvidhanHospital(data);
      return await hospital.save();
    } catch (error) {
      throw error;
    }
  }

  async update(query: any, data: any) {
    try {
      return await TransvidhanHospital.findOneAndUpdate(query, data, { new: true });
    } catch (error) {
      throw error;
    }
  }

  async delete(query: any) {
    try {
      return await TransvidhanHospital.findOneAndUpdate(query, { is_active: false }, { new: true });
    } catch (error) {
      throw error;
    }
  }

  async get(query: any) {
    try {
      return await TransvidhanHospital.findOne(query);
    } catch (error) {
      throw error;
    }
  }

  async list(query: any, per_page: number, page_no: number, sort: any) {
    try {
      // const options = {
      //   page: page_no,
      //   limit: per_page,
      //   sort: sort,
      // };

      // //@ts-ignore
      // const result = await TransvidhanHospital.paginate(query, options);
      
      // return {
      //   resp: result.docs,
      //   pagination: {
      //     total: result.totalDocs,
      //     page: result.page,
      //     limit: result.limit,
      //     totalPages: result.totalPages,
      //     hasNextPage: result.hasNextPage,
      //     hasPrevPage: result.hasPrevPage,
      //   },
      // };

                  let pagination = await getPagination(TransvidhanHospital, query, per_page, page_no)
                  let projection: any = "-__v -_id"
                  let resp = await listDocuments(TransvidhanHospital, query, per_page, page_no, sort, projection);
                  return { resp, pagination }
    } catch (error) {
      throw error;
    }
  }
}

export default Service;

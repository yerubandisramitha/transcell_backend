import Service from './service';
import { apiResponse } from '@transcell-backend/shared-utils';

const newService = new Service();

class Handler {
  async create(req: any, res: any, next: any) {
    try {
      const { body } = req;
      body.createdAt = new Date();
      const resp = await newService.create(body);
      return res.status(200).json(apiResponse.SUCCESS_RESP(resp, 'Mesen Collection Created Successfully'));
    } catch (err) {
      next(err);
    }
  }

  async update(req: any, res: any, next: any) {
    try {
      const { body, params } = req;
      const query = { id: params?.id };
      const getRecord = await newService.get(query);
      if (getRecord) {
        body.updatedAt = new Date();
        const resp = await newService.update(query, body);
        return res.status(200).json(apiResponse.SUCCESS_RESP(resp, 'Mesen Collection Updated Successfully'));
      }
      return res.status(404).json(
        apiResponse.FAILURE_RESP({}, { name: 'Record Not Found Error', message: 'Record Not Found' }, 'Record Not Found')
      );
    } catch (err) {
      next(err);
    }
  }

  async delete(req: any, res: any, next: any) {
    try {
      const { params } = req;
      const query = { id: params?.id };
      const resp = await newService.delete(query);
      return res.status(200).json(apiResponse.SUCCESS_RESP(resp, 'Mesen Collection Deleted Successfully'));
    } catch (err) {
      next(err);
    }
  }

  async get(req: any, res: any, next: any) {
    try {
      const { params } = req;
      const query = { id: params?.id };
      const resp = await newService.get(query);
      if (resp) {
        return res.status(200).json(apiResponse.SUCCESS_RESP(resp, 'Mesen Collection Retrieved Successfully'));
      }
      return res.status(404).json(
        apiResponse.FAILURE_RESP({}, { name: 'Record Not Found Error', message: 'Record Not Found' }, 'Record Not Found')
      );
    } catch (err) {
      next(err);
    }
  }

  async list(req: any, res: any, next: any) {
    try {
      const { query } = req;
      const filterQuery: any = {};
      const sort = { createdAt: -1 };
      const per_page = parseInt(query?.per_page) || -1;
      const page_no = parseInt(query?.page_no) || 1;
      const resp = await newService.list(filterQuery, per_page, page_no, sort);
      return res
        .status(200)
        .json(apiResponse.SUCCESS_RESP_WITH_PAGINATION(resp?.pagination, resp?.resp, 'Mesen Collections Retrieved Successfully'));
    } catch (err) {
      next(err);
    }
  }
}

export default Handler;

import { MesenCollection } from '@transcell-backend/shared-utils';
import {
  createDocument,
  updateDocument,
  deleteDocument,
  getOne,
  listDocuments,
  getPagination
} from '@transcell-backend/shared-utils';

class MesenCollectionService {
  async create(data: any) {
    return await createDocument(MesenCollection, data);
  }

  async update(query: any, data: any) {
    return await updateDocument(MesenCollection, query, data);
  }

  async delete(query: any) {
    return await deleteDocument(MesenCollection, query);
  }

  async get(query: any) {
    return await getOne(MesenCollection, query);
  }

  async list(query: any, per_page: any, page_no: any, sort: any) {
    const pagination = await getPagination(MesenCollection, query, per_page, page_no);
    const projection: any = '-__v';
    const resp = await listDocuments(MesenCollection, query, per_page, page_no, sort, projection);
    return { resp, pagination };
  }
}

export default MesenCollectionService;

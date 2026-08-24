import { MesenCollection, Payout } from '@transcell-backend/shared-utils';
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
    if ((data?.payment_status === 'PAID')) {
      const currentClientUniqueId = data?.client_unique_id;

      // Check if client_unique_id is null, undefined, or empty string
      if (!currentClientUniqueId || currentClientUniqueId === '' || currentClientUniqueId === null || currentClientUniqueId === undefined) {
        const now = new Date();
        const year = now.getFullYear();
        const month = String(now.getMonth() + 1).padStart(2, '0');
        const prefix = `MB-${year}-${month}-`;
        // Escape special regex characters in prefix for MongoDB regex
        const escapedPrefix = prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        // Find all records with client_unique_id matching the current year-month pattern
        // Allow any number of digits (not just 3) to handle overflow cases
        const allRecords = await MesenCollection.find(
          {
            client_unique_id: {
              $regex: `^${escapedPrefix}\\d+$`,
              $options: ''
            }
          },
          { client_unique_id: 1 }
        ).lean();
        // Extract the highest sequence number (can be any number of digits)
        let maxSeq = 0;
        for (const record of allRecords || []) {
          if (record.client_unique_id && typeof record.client_unique_id === 'string') {
            // Extract the sequence number from client_unique_id (can be any number of digits)
            const seqStr = record.client_unique_id.split('-').pop();
            if (seqStr && /^\d+$/.test(seqStr)) {
              const seqNum = parseInt(seqStr, 10);
              if (!isNaN(seqNum) && seqNum > maxSeq) {
                maxSeq = seqNum;
              }
            }
          }
        }
        // Generate next sequence number
        // If maxSeq < 1000, pad to 3 digits; otherwise use as-is (4+ digits)
        const nextSeqNum = maxSeq + 1;
        const nextSeq = nextSeqNum < 1000
          ? String(nextSeqNum).padStart(3, '0')
          : String(nextSeqNum);
        data.client_unique_id = `${prefix}${nextSeq}`;
      }
    }

    let create_record = await createDocument(MesenCollection, data);
    if (data?.payment_status === 'PAID') {
      let payout_payload = {
        payment_transaction_id: data?.payment_transaction_id || '-',
        payment_date: data?.payment_transaction_datetime,
        amount: data?.cost * 100,
        client_unique_id: data?.client_unique_id,
        payment_status: 'PAID',
        payment_type: data?.mode_of_payment,
        created_by_id: data?.created_by_id,
        created_by_role: data?.created_by_role,
        remarks: data?.cash_remarks || '',
        category: 'CELL',
      }
      await createDocument(Payout, payout_payload);
    }
    return create_record;
  }

  async update(query: any, data: any, user_id?: any, user_role?: any) {
    try {
      let old_data: any = await getOne(MesenCollection, query);

      if ((data?.payment_status === 'PAID')) {
        const currentClientUniqueId = old_data?.client_unique_id;

        // Check if client_unique_id is null, undefined, or empty string
        if (!currentClientUniqueId || currentClientUniqueId === '' || currentClientUniqueId === null || currentClientUniqueId === undefined) {
          const now = new Date();
          const year = now.getFullYear();
          const month = String(now.getMonth() + 1).padStart(2, '0');
          const prefix = `MB-${year}-${month}-`;
          // Escape special regex characters in prefix for MongoDB regex
          const escapedPrefix = prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          // Find all records with client_unique_id matching the current year-month pattern
          // Allow any number of digits (not just 3) to handle overflow cases
          const allRecords = await MesenCollection.find(
            {
              client_unique_id: {
                $regex: `^${escapedPrefix}\\d+$`,
                $options: ''
              }
            },
            { client_unique_id: 1 }
          ).lean();
          // Extract the highest sequence number (can be any number of digits)
          let maxSeq = 0;
          for (const record of allRecords || []) {
            if (record.client_unique_id && typeof record.client_unique_id === 'string') {
              // Extract the sequence number from client_unique_id (can be any number of digits)
              const seqStr = record.client_unique_id.split('-').pop();
              if (seqStr && /^\d+$/.test(seqStr)) {
                const seqNum = parseInt(seqStr, 10);
                if (!isNaN(seqNum) && seqNum > maxSeq) {
                  maxSeq = seqNum;
                }
              }
            }
          }
          // Generate next sequence number
          // If maxSeq < 1000, pad to 3 digits; otherwise use as-is (4+ digits)
          const nextSeqNum = maxSeq + 1;
          const nextSeq = nextSeqNum < 1000
            ? String(nextSeqNum).padStart(3, '0')
            : String(nextSeqNum);
          data.client_unique_id = `${prefix}${nextSeq}`;
        }
      }

      let update_record = await updateDocument(MesenCollection, query, data);

      if (data?.payment_status === 'PAID') {
        let payout_payload = {
          payment_transaction_id: data?.payment_transaction_id || '-',
          payment_date: data?.payment_transaction_datetime,
          amount: data?.cost * 100,
          client_unique_id: data?.client_unique_id || old_data?.client_unique_id,
          payment_status: 'PAID',
          payment_type: data?.mode_of_payment,
          created_by_id: user_id || old_data?.created_by_id || data?.created_by_id,
          created_by_role: user_role || old_data?.created_by_role || data?.created_by_role,
          remarks: data?.cash_remarks || '',
          category: 'CELL',
        }
        await createDocument(Payout, payout_payload);
      }
      return update_record;
    } catch (err) {
      console.log("Error ====>>>", err);
      throw err;
    }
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

import { Payout } from '@transcell-backend/shared-utils';
import {
    createDocument,
    updateDocument,
    deleteDocument,
    getOne,
    listDocuments,
    getPagination,
    upsertDocument
} from '@transcell-backend/shared-utils';
import mongoose from 'mongoose';

class PayoutService {
    async create(data: any) {
        try {
            return await createDocument(Payout, data);
        } catch (err) {
            console.log("Error ====>>>", err);
            throw err
        }
    }
    async upsert(query: any, data: any) {
        try {
            return await upsertDocument(Payout, query, data);
        } catch (err) {
            console.log("Error ====>>>", err);
            throw err
        }
    }
    async update(query: any, data: any) {
        try {
            return await updateDocument(Payout, query, data);
        } catch (err) {
            console.log("Error ====>>>", err);
            throw err
        }
    }
    async delete(query: any) {
        try {
            return await deleteDocument(Payout, query);
        } catch (err) {
            console.log("Error ====>>>", err);
            throw err
        }
    }
    async get(query: any) {
        try {
            return await getOne(Payout, query);
        } catch (err) {
            console.log("Error ====>>>", err);
            throw err
        }
    }
    async list(query: any, per_page: any, page_no: any, sort: any) {
        try {
            console.log("Query in service:", query);
            let pagination = await getPagination(Payout, query, per_page, page_no)
            let projection: any = "-__v -_id"
            let resp = await listDocuments(Payout, query, per_page, page_no, sort, projection);
            return { resp, pagination }
        } catch (err) {
            console.log("Error ====>>>", err);
            throw err
        }
    }

    async listScellcareGrouped(matchFilter: any, per_page: number, page_no: number, sort: any) {
        try {
            const pipeline: mongoose.PipelineStage[] = [
                { $match: matchFilter },
                { $sort: sort || { createdAt: -1 } },
                {
                    $group: {
                        _id: "$user_unique_id",
                        client_unique_id: { $first: "$client_unique_id" },
                        category: { $first: "$category" },
                        total_amount: { $sum: "$amount" },
                        payout_count: { $sum: 1 },
                        _latestCreatedAt: { $first: "$createdAt" },
                        created_by_id: { $first: "$created_by_id" },
                        created_by_role: { $first: "$created_by_role" },
                        payouts: {
                            $push: {
                                id: "$id",
                                payment_transaction_id: "$payment_transaction_id",
                                amount: "$amount",
                                payment_type: "$payment_type",
                                payment_date: "$payment_date",
                                payment_status: "$payment_status",
                                payment_stage: "$payment_stage",
                                payment_receipt_link: "$payment_receipt_link",
                                notes: "$notes",
                                created_by_id: "$created_by_id",
                                created_by_role: "$created_by_role",
                                user_unique_id: "$user_unique_id",
                                client_unique_id: "$client_unique_id",
                                category: "$category",
                                loan_id: "$loan_id",
                                createdAt: "$createdAt",
                                updatedAt: "$updatedAt"
                            }
                        }
                    }
                },
                { $sort: { _latestCreatedAt: -1 } },
                {
                    $facet: {
                        metadata: [{ $count: "total" }],
                        data: per_page > 0
                            ? [{ $skip: (page_no - 1) * per_page }, { $limit: per_page }]
                            : [{ $skip: 0 }]
                    }
                }
            ];

            const result = await Payout.aggregate(pipeline).allowDiskUse(true).exec();
            const totalRows = result[0]?.metadata[0]?.total || 0;
            const groups = result[0]?.data || [];

            const resp = groups.map((g: any) => ({
                user_unique_id: g._id,
                client_unique_id: g.client_unique_id,
                category: g.category,
                total_amount: g.total_amount,
                payout_count: g.payout_count,
                _latestCreatedAt: g._latestCreatedAt,
                created_by_id: g.created_by_id,
                created_by_role: g.created_by_role,
                payouts: g.payouts,
            }));

            const pagination = {
                per_page: per_page > 0 ? per_page : totalRows,
                page_no: page_no,
                total_rows: totalRows,
                total_pages: per_page > 0 ? Math.ceil(totalRows / per_page) : 1,
            };

            return { resp, pagination };
        } catch (err) {
            console.log("Error ====>>>", err);
            throw err;
        }
    }
    async listTransvidhanGrouped(matchFilter: any, per_page: number, page_no: number, sort: any) {
        try {
            const pipeline: mongoose.PipelineStage[] = [
                { $match: matchFilter },
                { $sort: sort || { createdAt: -1 } },
                {
                    $group: {
                        _id: "$client_unique_id",
                        user_unique_id: { $first: "$user_unique_id" },
                        category: { $first: "$category" },
                        total_amount: { $sum: "$amount" },
                        payout_count: { $sum: 1 },
                        _latestCreatedAt: { $first: "$createdAt" },
                        created_by_id: { $first: "$created_by_id" },
                        created_by_role: { $first: "$created_by_role" },
                        payouts: {
                            $push: {
                                id: "$id",
                                payment_transaction_id: "$payment_transaction_id",
                                amount: "$amount",
                                payment_type: "$payment_type",
                                payment_date: "$payment_date",
                                payment_status: "$payment_status",
                                payment_stage: "$payment_stage",
                                payment_receipt_link: "$payment_receipt_link",
                                notes: "$notes",
                                created_by_id: "$created_by_id",
                                created_by_role: "$created_by_role",
                                user_unique_id: "$user_unique_id",
                                client_unique_id: "$client_unique_id",
                                category: "$category",
                                loan_id: "$loan_id",
                                createdAt: "$createdAt",
                                updatedAt: "$updatedAt"
                            }
                        }
                    }
                },
                { $sort: { _latestCreatedAt: -1 } },
                {
                    $facet: {
                        metadata: [{ $count: "total" }],
                        data: per_page > 0
                            ? [{ $skip: (page_no - 1) * per_page }, { $limit: per_page }]
                            : [{ $skip: 0 }]
                    }
                }
            ];

            const result = await Payout.aggregate(pipeline).allowDiskUse(true).exec();
            const totalRows = result[0]?.metadata[0]?.total || 0;
            const groups = result[0]?.data || [];

            const resp = groups.map((g: any) => ({
                client_unique_id: g._id,
                user_unique_id: g.user_unique_id,
                category: g.category,
                total_amount: g.total_amount,
                payout_count: g.payout_count,
                _latestCreatedAt: g._latestCreatedAt,
                created_by_id: g.created_by_id,
                created_by_role: g.created_by_role,
                payouts: g.payouts,
            }));

            const pagination = {
                per_page: per_page > 0 ? per_page : totalRows,
                page_no: page_no,
                total_rows: totalRows,
                total_pages: per_page > 0 ? Math.ceil(totalRows / per_page) : 1,
            };

            return { resp, pagination };
        } catch (err) {
            console.log("Error ====>>>", err);
            throw err;
        }
    }
}

export default PayoutService;



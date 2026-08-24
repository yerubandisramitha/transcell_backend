import { ScellcareLead, Payout, Pregen, Transvidan, SalesExecutive, User, TerritoryManager, MesenCollection, ProcedureCollection, TransvidhanEnrollment } from '@transcell-backend/shared-utils';

import {
    getOne
} from '@transcell-backend/shared-utils';

class LookupCodeService {

    async leadData(query: any) {
        try {
            let leadData: any = await getOne(ScellcareLead, query);

            // Define the ordered status list
            const statusOrder = [
                "new",
                "Telecalling & Sales",
                "Sales Engagement",
                "Package Approval",
                "Payment",
                "Documents",
                "Paramedic Assignment",
                "Sample Collection",
                "Technical Processing",
                "Generated PDF"
            ];

            // Get current status from leadData
            const currentStatus = leadData?.status || "new";

            // Find the index of current status in the ordered list
            const currentStatusIndex = statusOrder.indexOf(currentStatus);

            // If status not found in order, default to index 0
            const statusIndex = currentStatusIndex >= 0 ? currentStatusIndex : 0;

            // Map each status to its state
            const statusMap: any = {};
            statusOrder.forEach((status, index) => {
                if (index < statusIndex) {
                    // Statuses before current are completed
                    statusMap[status] = "Completed";
                } else if (index === statusIndex) {
                    // If the current status is the final one (Generated PDF), mark it as Completed
                    if (status === "Generated PDF") {
                        statusMap[status] = "Completed";
                    } else {
                        // Other current statuses are in-progress
                        statusMap[status] = "In-progress";
                    }
                } else {
                    // Statuses after current are not started
                    statusMap[status] = "Not-Started";
                }
            });

            let response = {
                leadData: leadData,
                statusMap: statusMap
            }
            return response;
        } catch (err) {
            console.log("Error ====>>>", err);
            throw err
        }
    }

    async adminDashboard(query: any) {
        try {
            let totalLeads = await ScellcareLead.countDocuments({})
            let totalTransvidanRecords = await Transvidan.countDocuments({})


            // Calculate total amount for paid payouts
            // Amounts are stored as *100, so we sum and divide by 100
            let totalPayoutAmountResult = await Payout.aggregate([
                { $match: { payment_status: 'PAID' } },
                { $group: { _id: null, totalAmount: { $sum: '$amount' } } }
            ]);

            // Extract total amount and divide by 100 (since amounts are stored as *100)
            let totalPayoutAmount = totalPayoutAmountResult.length > 0
                ? (totalPayoutAmountResult[0].totalAmount / 100)
                : 0;

            let totalNewLeadRecords = await ScellcareLead.countDocuments({ status: "new" })
            let totalTelecallingRecords = await ScellcareLead.countDocuments({ status: "Telecalling & Sales" })
            let totalPackageApprovalRecords = await ScellcareLead.countDocuments({ status: "Package Approval" })
            let totalPaymentRecords = await ScellcareLead.countDocuments({ status: "Payment" })
            let totalDocumentRecords = await ScellcareLead.countDocuments({ status: "Documents" })
            let totalParamedicAssignmentRecords = await ScellcareLead.countDocuments({ status: "Paramedic Assignment" })
            let totalSampleCollectionRecords = await ScellcareLead.countDocuments({ status: "Sample Collection" })

            let totalTechnicalProcessingRecords = await ScellcareLead.countDocuments({ status: "Technical Processing" })

            let totalReportGeneratedRecords = await ScellcareLead.countDocuments({ status: "Generated PDF" })


            let response = {
                totalLeads: totalLeads,
                totalPayoutAmount: totalPayoutAmount,
                totalTransvidanRecords: totalTransvidanRecords,
                totalNewLeadRecords,
                totalTelecallingRecords,
                totalPackageApprovalRecords,
                totalPaymentRecords,
                totalParamedicAssignmentRecords,
                totalDocumentRecords,
                totalSampleCollectionRecords: totalSampleCollectionRecords,
                totalTechnicalProcessingRecords: totalTechnicalProcessingRecords,
                totalReportGeneratedRecords: totalReportGeneratedRecords,
            }
            return response;
        } catch (err) {
            console.log("Error ====>>>", err);
            throw err
        }
    }

    async leadCountSummary(query: any) {
        try {
            // Build base filter query from query parameters
            // let filterQuery: any = {};
            // if (query) {
            //     filterQuery = { ...query };
            // }

            // Get total count
            let total = await Pregen.countDocuments();
            let totalPayoutAmountResult = await Payout.aggregate([
                { $match: { payment_status: 'PAID', category: 'PREGEN' } },
                { $group: { _id: null, totalAmount: { $sum: '$amount' } } }
            ]);

            let totalPayoutAmount = totalPayoutAmountResult.length > 0
                ? (totalPayoutAmountResult[0].totalAmount / 100)
                : 0;

            let reportGenerated = await Pregen.countDocuments({ status: "Report Generated" });
            let completed = reportGenerated; // Same as reportGenerated

            let paymentPending = await Pregen.countDocuments({ payment_status: "pending" });

            let paymentCompleted = await Pregen.countDocuments({ payment_status: "completed" });

            // Count leads that are at/after sample collection scheduled stage (as requested)
            let samplesCollected = await Pregen.countDocuments({
                status: { $in: ["Sample Collection Scheduled", "Report Generated"] }
            });

            const summary = {
                total: total,
                totalPayoutAmount: totalPayoutAmount,
                paymentPending: paymentPending,
                paymentCompleted: paymentCompleted,
                samplesCollected: samplesCollected,
                reportGenerated: reportGenerated,
                completed: completed
            };

            return summary;
        } catch (err) {
            console.log("Error ====>>>", err);
            throw err;
        }
    }

    async tranvidanCountSummary(query: any) {
        try {
            const baseQuery = query || {};

            // Transvidan Counts
            const totalTransvidanRecords = await Transvidan.countDocuments(baseQuery);

            // Existing logic
            // let productReceivedCount = await Transvidan.countDocuments({
            //     ...baseQuery,
            //     status: { $in: ["sample-processing", "product-shipment"] }
            // });
            // let productDispatchedCount = await Transvidan.countDocuments({
            //     ...baseQuery,
            //     status: "product-shipment",
            //     remaining_cassettes_cryo_preserved: { $gt: 0 }
            // });
            // let productCompletedCount = await Transvidan.countDocuments({
            //     ...baseQuery,
            //     status: "product-shipment",
            //     remaining_cassettes_cryo_preserved: 0
            // });

            // Specific status counts
            let transvidanPatientEnrollmentCount = await Transvidan.countDocuments({ ...baseQuery, status: "patient-enrollment" });
            let transvidanPartiallyPaidCount = await Transvidan.countDocuments({ ...baseQuery, status: "partially-paid" });
            let transvidanPaymentPendingCount = await Transvidan.countDocuments({ ...baseQuery, status: "payment-pending" });
            let transvidanPaymentCompletedCount = await Transvidan.countDocuments({ ...baseQuery, status: "payment-completed" });
            let transvidanSampleProcessingCount = await Transvidan.countDocuments({ ...baseQuery, status: "sample-processing" });
            let transvidanProductShipmentCount = await Transvidan.countDocuments({ ...baseQuery, status: "product-shipment" });

            // Mesen Counts
            const totalMesenRecords = await MesenCollection.countDocuments(baseQuery);
            let autologousCount = await MesenCollection.countDocuments({
                ...baseQuery,
                transplant_type: { $regex: /autologous/i }
            });
            let allogenicCount = await MesenCollection.countDocuments({
                ...baseQuery,
                transplant_type: { $regex: /allogenic/i }
            });
            let minus_80_celsiusCount = await MesenCollection.countDocuments({
                ...baseQuery,
                cell_condition: "minus_80_celsius"
            });
            let two_8_celsiusCount = await MesenCollection.countDocuments({
                ...baseQuery,
                cell_condition: "2_8_celsius"
            });

            // Procedure Counts
            const totalProcedureRecords = await ProcedureCollection.countDocuments(baseQuery);
            let patientEnrollmentCount = await TransvidhanEnrollment.countDocuments(baseQuery);

            let procedurePatientEnrollmentStatusCount = await ProcedureCollection.countDocuments({ ...baseQuery, status: "patient-enrollment" });
            let procedurePartiallyPaidCount = await ProcedureCollection.countDocuments({ ...baseQuery, status: "partially-paid" });
            let procedurePaymentPendingCount = await ProcedureCollection.countDocuments({ ...baseQuery, status: "payment-pending" });
            let procedurePaymentCompletedCount = await ProcedureCollection.countDocuments({ ...baseQuery, status: "payment-completed" });
            let procedureSampleProcessingCount = await ProcedureCollection.countDocuments({ ...baseQuery, status: "sample-processing" });
            let procedureProductShipmentCount = await ProcedureCollection.countDocuments({ ...baseQuery, status: "product-shipment" });

            let response = {
                // Transvidan
                totalTransvidanRecords,
                // productReceivedCount,
                // productDispatchedCount,
                // productCompletedCount,
                transvidanPatientEnrollmentCount,
                transvidanPartiallyPaidCount,
                transvidanPaymentPendingCount,
                transvidanPaymentCompletedCount,
                transvidanSampleProcessingCount,
                transvidanProductShipmentCount,

                // Mesen
                totalMesenRecords,
                autologousCount,
                allogenicCount,
                minus_80_celsiusCount,
                two_8_celsiusCount,

                // Procedure
                totalProcedureRecords,
                patientEnrollmentCount,
                procedurePatientEnrollmentStatusCount,
                procedurePartiallyPaidCount,
                procedurePaymentPendingCount,
                procedurePaymentCompletedCount,
                procedureSampleProcessingCount,
                procedureProductShipmentCount,
            }
            return response;
        } catch (err) {
            console.log("Error ====>>>", err);
            throw err;
        }
    }

    private getPackageBaseAmount(lead: any): number {
        if (!lead) return 0;
        const requested = typeof lead.package_amount_requested === "number" ? lead.package_amount_requested : 0;
        const base = typeof lead.package_amount === "number" ? lead.package_amount : 0;
        return requested > 0 ? requested : base;
    }

    private computeFinancialsForLeads(leads: any[]): { totalEnrollments: number; enrolledAmount: number; receivedAmount: number; pendingAmount: number } {
        let totalEnrollments = 0;
        let enrolledAmount = 0;
        let receivedAmount = 0;
        let pendingAmount = 0;

        for (const lead of leads) {
            totalEnrollments += 1;

            const packageAmount = this.getPackageBaseAmount(lead);
            const remaining = typeof lead.remaining_amount === "number" ? lead.remaining_amount : 0;
            const paymentStatus = lead.payment_status || "";

            enrolledAmount += packageAmount;

            if (paymentStatus === "PAID") {
                receivedAmount += packageAmount;
            } else if (paymentStatus === "PARTIALLY_PAID") {
                const collectedPart = packageAmount - remaining;
                if (collectedPart > 0) {
                    receivedAmount += collectedPart;
                }
                if (remaining > 0) {
                    pendingAmount += remaining;
                }
            } else if (paymentStatus === "NOT-PAID") {
                pendingAmount += packageAmount;
            }
        }

        return { totalEnrollments, enrolledAmount, receivedAmount, pendingAmount };
    }

    private async buildScellcareTechnicalMetrics() {
        const leads = await ScellcareLead.find(
            {},
            {
                package_amount: 1,
                package_amount_requested: 1,
                payment_status: 1,
                remaining_amount: 1,
                status: 1,
            }
        ).lean();

        const { totalEnrollments, enrolledAmount, receivedAmount, pendingAmount } = this.computeFinancialsForLeads(leads || []);

        let samplesCollected = 0;
        let technicalProcessing = 0;
        let reportsCompleted = 0;
        let reportsPending = 0;

        for (const lead of leads || []) {
            const rawStatus = lead?.status;
            const status = typeof rawStatus === "string" ? rawStatus.trim() : "";
            const statusLower = status.toLowerCase();

            if (status === "Sample Collection") {
                samplesCollected += 1;
            } else if (status === "Technical Processing") {
                technicalProcessing += 1;
            } else if (status === "Generated PDF") {
                reportsCompleted += 1;
            }

            const isTechnical = statusLower === "technical processing";
            const isGenerated = statusLower === "generated pdf";

            // Any lead not yet at Technical Processing / Generated PDF is considered "Reports Pending"
            if (!isTechnical && !isGenerated) {
                reportsPending += 1;
            }
        }

        return {
            totalEnrollments,
            enrolledAmount,
            receivedAmount,
            pendingAmount,
            samplesCollected,
            technicalProcessing,
            reportsCompleted,
            reportsPending,
            upcomingReports: technicalProcessing,
            reportsGenerated: reportsCompleted,
        };
    }

    private async buildTelecallerMetrics() {
        const totalLeads = await ScellcareLead.countDocuments({});
        const newLeads = await ScellcareLead.countDocuments({ status: "new" });
        const followUpLeads = await ScellcareLead.countDocuments({ call_outcome: "follow-up" });
        const cancelledLeads = await ScellcareLead.countDocuments({ call_outcome: "rejected" });
        const appointmentLeads = await ScellcareLead.countDocuments({ call_outcome: "interested" });

        return {
            totalLeads,
            newLeads,
            followUpLeads,
            cancelledLeads,
            appointmentLeads,
        };
    }

    private async buildCounsellorMetrics(userContext: { email?: string | null } = {}) {
        const email = userContext?.email || "";
        let baseFilter: any = {};

        if (email) {
            const user: any = await getOne(User, { email: email });
            const userRecord = Array.isArray(user) ? user[0] : user;
            if (userRecord) {
                baseFilter = {
                    created_by_role: 'COUNSELLOR',
                    created_by_id: userRecord.id
                };
            }
        }

        const totalLeads = await ScellcareLead.countDocuments(baseFilter);
        const rejectedLeads = await ScellcareLead.countDocuments({
            $and: [
                baseFilter,
                { $or: [{ call_outcome: "rejected" }, { status: "Rejected" }] }
            ]
        });
        const followUpLeads = await ScellcareLead.countDocuments({ ...baseFilter, call_outcome: "follow-up" });
        const notInterestedLeads = await ScellcareLead.countDocuments({ ...baseFilter, call_outcome: "not-interested" });
        const interestedLeads = await ScellcareLead.countDocuments({
            $and: [
                baseFilter,
                { $or: [{ call_outcome: "interested" }, { client_status: "accepted" }] }
            ]
        });

        return {
            totalLeads,
            rejectedLeads,
            followUpLeads,
            notInterestedLeads,
            interestedLeads,
        };
    }

    private async buildSalesExecutiveMetrics(userContext: { email?: string | null }) {
        const email = userContext?.email || "";

        if (!email) {
            return {
                totalEnrollments: 0,
                enrolledAmount: 0,
                interestedLeads: 0,
                notInterestedLeads: 0,
                rejectedLeads: 0,
                followUpLeads: 0,
                amountCollected: 0,
                amountPending: 0,
            };
        }

        const salesExecutive: any = await SalesExecutive.findOne({ email_address: email }).lean();

        let baseFilter: any = {};

        if (!salesExecutive) {
            // If no salesExecutive found, check if user record exists
            const user: any = await getOne(User, { email: email });
            const userRecord = Array.isArray(user) ? user[0] : user;

            if (!userRecord) {
                // If neither salesExecutive nor user exists, return zeros
                return {
                    totalEnrollments: 0,
                    enrolledAmount: 0,
                    interestedLeads: 0,
                    notInterestedLeads: 0,
                    rejectedLeads: 0,
                    followUpLeads: 0,
                    amountCollected: 0,
                    amountPending: 0,
                };
            }
            // If user exists, proceed without assigned_sales_executive filter (baseFilter remains {})
        } else {
            // If salesExecutive exists, use assigned_sales_executive filter
            const salesExecId = salesExecutive.id;
            baseFilter = {
                $or: [
                    { assigned_sales_executive: salesExecId },
                    { created_by_role: 'SALES_EXECUTIVE', created_by_id: salesExecId }
                ]
            };
        }

        const totalEnrollments = await ScellcareLead.countDocuments(baseFilter);
        const interestedLeads = await ScellcareLead.countDocuments({
            $and: [
                baseFilter,
                { $or: [{ call_outcome: "interested" }, { client_status: "accepted" }] }
            ]
        });
        const notInterestedLeads = await ScellcareLead.countDocuments({ ...baseFilter, call_outcome: "not-interested" });
        const rejectedLeads = await ScellcareLead.countDocuments({
            $and: [
                baseFilter,
                { $or: [{ call_outcome: "rejected" }, { status: "Rejected" }] }
            ]
        });

        const followUpLeads = await ScellcareLead.countDocuments({ ...baseFilter, call_outcome: "follow-up" });

        const leads = await ScellcareLead.find(
            baseFilter,
            {
                package_amount: 1,
                package_amount_requested: 1,
                payment_status: 1,
                remaining_amount: 1,
            }
        ).lean();

        let enrolledAmount = 0;
        let amountCollected = 0;
        let amountPending = 0;

        for (const lead of leads || []) {
            const packageAmount = this.getPackageBaseAmount(lead);
            const remaining = typeof lead.remaining_amount === "number" ? lead.remaining_amount : 0;
            const paymentStatus = lead.payment_status || "";

            enrolledAmount += packageAmount;

            if (paymentStatus === "PAID") {
                amountCollected += packageAmount;
            } else if (paymentStatus === "PARTIALLY_PAID") {
                const collectedPart = packageAmount - remaining;
                if (collectedPart > 0) {
                    amountCollected += collectedPart;
                }
                if (remaining > 0) {
                    amountPending += remaining;
                }
            } else if (paymentStatus === "NOT-PAID") {
                amountPending += packageAmount;
            }
        }

        return {
            totalEnrollments,
            enrolledAmount,
            interestedLeads,
            notInterestedLeads,
            rejectedLeads,
            followUpLeads,
            amountCollected,
            amountPending,
        };
    }

    private async buildAccountsMetrics(queryParams: any = {}) {
        // Build date filter for Payout amounts (if provided)
        let payoutDateFilter: any = {};
        if (queryParams.from_date || queryParams.to_date) {
            payoutDateFilter.createdAt = {};
            if (queryParams.from_date) {
                const from_date = new Date(queryParams.from_date);
                from_date.setHours(0, 0, 0, 0);
                payoutDateFilter.createdAt.$gte = from_date;
            }
            if (queryParams.to_date) {
                const to_date = new Date(queryParams.to_date);
                to_date.setHours(23, 59, 59, 999);
                payoutDateFilter.createdAt.$lte = to_date;
            }
        }

        // Get amounts from Payout collection with date filter
        // Amounts are stored as *100, so we sum and divide by 100
        const scellcarePayoutResult = await Payout.aggregate([
            {
                $match: {
                    ...payoutDateFilter,
                    payment_status: 'PAID',
                    category: 'SCELLCARE'
                }
            },
            { $group: { _id: null, totalAmount: { $sum: '$amount' } } }
        ]);

        const pregenPayoutResult = await Payout.aggregate([
            {
                $match: {
                    ...payoutDateFilter,
                    payment_status: 'PAID',
                    category: 'PREGEN'
                }
            },
            { $group: { _id: null, totalAmount: { $sum: '$amount' } } }
        ]);

        const transvidanPayoutResult = await Payout.aggregate([
            {
                $match: {
                    ...payoutDateFilter,
                    payment_status: 'PAID',
                    category: 'TRANSVIDHAN'
                }
            },
            { $group: { _id: null, totalAmount: { $sum: '$amount' } } }
        ]);

        const cellPayoutResult = await Payout.aggregate([
            {
                $match: {
                    ...payoutDateFilter,
                    payment_status: 'PAID',
                    category: 'CELL'
                }
            },
            { $group: { _id: null, totalAmount: { $sum: '$amount' } } }
        ]);

        const procedurePayoutResult = await Payout.aggregate([
            {
                $match: {
                    ...payoutDateFilter,
                    payment_status: 'PAID',
                    category: 'PROCEDURE'
                }
            },
            { $group: { _id: null, totalAmount: { $sum: '$amount' } } }
        ]);

        const totalScellcareAmount = scellcarePayoutResult.length > 0
            ? (scellcarePayoutResult[0].totalAmount / 100)
            : 0;

        const totalPregenAmount = pregenPayoutResult.length > 0
            ? (pregenPayoutResult[0].totalAmount / 100)
            : 0;

        const totalTransvidanAmount = transvidanPayoutResult.length > 0
            ? (transvidanPayoutResult[0].totalAmount / 100)
            : 0;

        const totalCellAmount = cellPayoutResult.length > 0
            ? (cellPayoutResult[0].totalAmount / 100)
            : 0;

        const totalProcedureAmount = procedurePayoutResult.length > 0
            ? (procedurePayoutResult[0].totalAmount / 100)
            : 0;

        const totalAmount = totalScellcareAmount + totalPregenAmount + totalTransvidanAmount + totalCellAmount + totalProcedureAmount;

        // Get counts and remaining amount WITHOUT date filter (all-time)
        // Fetch all Scellcare leads for counts and remaining amount
        const scellcareLeads = await ScellcareLead.find(
            {},
            {
                payment_status: 1,
                remaining_amount: 1,
            }
        ).lean();

        // Fetch all Pregen records for counts
        const pregenRecords = await Pregen.find(
            {},
            {
                payment_status: 1,
            }
        ).lean();

        const transvidanRecords = await Transvidan.find(
            {},
            {
                payment_status: 1,
            }
        ).lean();

        const mesenRecords = await MesenCollection.find(
            {},
            {
                payment_status: 1,
            }
        ).lean();

        const procedureRecords = await ProcedureCollection.find(
            {},
            {
                payment_status: 1,
            }
        ).lean();

        // Calculate Scellcare counts and remaining amount (all-time, no date filter)
        let scellcareRemainingAmount = 0;
        let scellcareCompletedCount = 0;
        let scellcarePendingCount = 0;

        for (const lead of scellcareLeads || []) {
            const remaining = typeof lead.remaining_amount === "number" ? lead.remaining_amount : 0;
            const paymentStatus = lead.payment_status || "";

            scellcareRemainingAmount += remaining;

            if (paymentStatus === "PAID") {
                scellcareCompletedCount += 1;
            } else if (paymentStatus === "PARTIALLY_PAID" || paymentStatus === "NOT-PAID") {
                scellcarePendingCount += 1;
            }
        }

        // Calculate Pregen counts (all-time, no date filter)
        let pregenCompletedCount = 0;
        let pregenPendingCount = 0;

        for (const pregen of pregenRecords || []) {
            const paymentStatus = pregen.payment_status || "";

            if (paymentStatus === "completed") {
                pregenCompletedCount += 1;
            } else if (paymentStatus === "pending" || paymentStatus === "failed") {
                pregenPendingCount += 1;
            }
        }
        let transvidanCompletedCount = 0;
        let transvidanPendingCount = 0;
        for (const transvidan of transvidanRecords || []) {
            const paymentStatus = transvidan.payment_status || "";
            if (paymentStatus === "PAID") {
                transvidanCompletedCount += 1;
            } else {
                transvidanPendingCount += 1;
            }
        }

        let cellCompletedCount = 0;
        let cellPendingCount = 0;
        for (const cell of mesenRecords || []) {
            const paymentStatus = cell.payment_status || "";
            if (paymentStatus === "PAID") {
                cellCompletedCount += 1;
            } else {
                cellPendingCount += 1;
            }
        }

        let procedureCompletedCount = 0;
        let procedurePendingCount = 0;
        for (const procedure of procedureRecords || []) {
            const paymentStatus = procedure.payment_status || "";
            if (paymentStatus === "PAID") {
                procedureCompletedCount += 1;
            } else {
                procedurePendingCount += 1;
            }
        }

        return {
            totalAmount,
            totalScellcareAmount,
            scellcareRemainingAmount,
            totalPregenAmount,
            totalTransvidanAmount,
            totalCellAmount,
            totalProcedureAmount,
            scellcareCompletedCount,
            scellcarePendingCount,
            pregenCompletedCount,
            pregenPendingCount,
            transvidanCompletedCount,
            transvidanPendingCount,
            cellCompletedCount,
            cellPendingCount,
            procedureCompletedCount,
            procedurePendingCount,
        };
    }

    private async buildTerritoryManagerMetrics(userContext: { email?: string | null }) {
        const email = userContext?.email || "";

        if (!email) {
            return {
                totalEnrollments: 0,
                enrolledAmount: 0,
                interestedLeads: 0,
                notInterestedLeads: 0,
                rejectedLeads: 0,
                followUpLeads: 0,
                amountCollected: 0,
                amountPending: 0,
                totalSampleCollectionRecords: 0,
                totalTechnicalProcessingRecords: 0,
                totalReportGeneratedRecords: 0,
            };
        }

        const territoryManager: any = await getOne(TerritoryManager, { email: email });
        const tmRecord = Array.isArray(territoryManager) ? territoryManager[0] : territoryManager;

        let baseFilter: any = {};
        if (tmRecord && tmRecord.assigned_sales_executives && tmRecord.assigned_sales_executives.length > 0) {
            baseFilter = {
                assigned_sales_executive: { $in: tmRecord.assigned_sales_executives }
            };
        } else {
            baseFilter = {
                assigned_sales_executive: { $in: [] }
            };
        }

        const totalEnrollments = await ScellcareLead.countDocuments(baseFilter);
        const interestedLeads = await ScellcareLead.countDocuments({
            $and: [
                baseFilter,
                { $or: [{ call_outcome: "interested" }, { client_status: "accepted" }] }
            ]
        });
        const notInterestedLeads = await ScellcareLead.countDocuments({ ...baseFilter, call_outcome: "not-interested" });
        const rejectedLeads = await ScellcareLead.countDocuments({
            $and: [
                baseFilter,
                { $or: [{ call_outcome: "rejected" }, { status: "Rejected" }] }
            ]
        });

        const followUpLeads = await ScellcareLead.countDocuments({ ...baseFilter, call_outcome: "follow-up" });

        const totalSampleCollectionRecords = await ScellcareLead.countDocuments({ ...baseFilter, status: "Sample Collection" });
        const totalTechnicalProcessingRecords = await ScellcareLead.countDocuments({ ...baseFilter, status: "Technical Processing" });
        const totalReportGeneratedRecords = await ScellcareLead.countDocuments({ ...baseFilter, status: "Generated PDF" });

        const leads = await ScellcareLead.find(
            baseFilter,
            {
                package_amount: 1,
                package_amount_requested: 1,
                payment_status: 1,
                remaining_amount: 1,
            }
        ).lean();

        let enrolledAmount = 0;
        let amountCollected = 0;
        let amountPending = 0;

        for (const lead of leads || []) {
            const packageAmount = this.getPackageBaseAmount(lead);
            const remaining = typeof lead.remaining_amount === "number" ? lead.remaining_amount : 0;
            const paymentStatus = lead.payment_status || "";

            enrolledAmount += packageAmount;

            if (paymentStatus === "PAID") {
                amountCollected += packageAmount;
            } else if (paymentStatus === "PARTIALLY_PAID") {
                const collectedPart = packageAmount - remaining;
                if (collectedPart > 0) {
                    amountCollected += collectedPart;
                }
                if (remaining > 0) {
                    amountPending += remaining;
                }
            } else if (paymentStatus === "NOT-PAID") {
                amountPending += packageAmount;
            }
        }

        return {
            totalEnrollments,
            enrolledAmount,
            interestedLeads,
            notInterestedLeads,
            rejectedLeads,
            followUpLeads,
            amountCollected,
            amountPending,
            totalSampleCollectionRecords,
            totalTechnicalProcessingRecords,
            totalReportGeneratedRecords,
        };
    }

    async roleDashboard(role: string | undefined | null, userContext: { email?: string | null, id?: number | null } = {}, queryParams: any = {}) {
        try {
            // role is expected to be the canonical role code string (e.g. "ADMIN", "SCELLCARE_TECHNICAL")
            const roleCode = role ? String(role) : "";

            // ADMIN / MASTER (and roles that should see full global dashboard) use existing admin metrics
            if (roleCode === "ADMIN" || roleCode === "MASTER" || roleCode === "SALES_HEAD") {
                return await this.adminDashboard({});
            }

            // ACCOUNTS: financial metrics with date filtering
            if (roleCode === "ACCOUNTS") {
                const accountsMetrics = await this.buildAccountsMetrics(queryParams);
                return { accountsMetrics };
            }

            // SCELLCARE_TECHNICAL: only Scellcare financial + sample summary
            if (roleCode === "SCELLCARE_TECHNICAL") {
                const scellcareTechnicalMetrics = await this.buildScellcareTechnicalMetrics();
                return { scellcareTechnicalMetrics };
            }

            // TELE_CALLER: only telecaller metrics
            if (roleCode === "TELE_CALLER") {
                const telecallerMetrics = await this.buildTelecallerMetrics();
                return { telecallerMetrics };
            }

            // COUNSELLOR: only counsellor metrics
            if (roleCode === "COUNSELLOR") {
                const counsellorMetrics = await this.buildCounsellorMetrics(userContext);
                return { counsellorMetrics };
            }

            // SALES_EXECUTIVE: only metrics for the assigned leads
            if (roleCode === "SALES_EXECUTIVE") {
                const salesExecutiveMetrics = await this.buildSalesExecutiveMetrics(userContext);
                return { salesExecutiveMetrics };
            }

            // TERRITORY_MANAGER: metrics for the assigned sales executives
            if (roleCode === "TERRITORY_MANAGER") {
                const territoryManagerMetrics = await this.buildTerritoryManagerMetrics(userContext);
                return {
                    territoryManagerMetrics,
                    totalLeads: territoryManagerMetrics.totalEnrollments,
                    totalSampleCollectionRecords: territoryManagerMetrics.totalSampleCollectionRecords,
                    totalTechnicalProcessingRecords: territoryManagerMetrics.totalTechnicalProcessingRecords,
                    totalReportGeneratedRecords: territoryManagerMetrics.totalReportGeneratedRecords
                };
            }

            // TRANSVIDHAN_HOSPITAL: Transvidhan Summary metrics
            if (roleCode === "TRANSVIDHAN_HOSPITAL" || roleCode === "TRANSVIDAN_TECHNICAL") {
                let transvidhanQuery = { ...queryParams };
                if (userContext.id && roleCode === "TRANSVIDHAN_HOSPITAL") {
                    transvidhanQuery.created_by_id = userContext.id;
                }
                const transvidanCountSummaryData = await this.tranvidanCountSummary(transvidhanQuery);
                // Return it flat if frontend expects it, or inside an object. 
                // Since frontend references transvidanCountSummaryData.xyz, let's wrap it.
                return { transvidanCountSummaryData };
            }

            // Default: no specific metrics defined for this role yet
            return {};
        } catch (err) {
            console.log("Error ====>>>", err);
            throw err;
        }
    }
}

export default LookupCodeService



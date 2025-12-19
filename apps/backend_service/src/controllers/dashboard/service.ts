import { ScellcareLead, Payout, Pregen, Transvidan } from '@transcell-backend/shared-utils';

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
            let totalTransvidanRecords = await Transvidan.countDocuments({ })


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

            let reportGenerated = await Pregen.countDocuments({status: "Report Generated" });
            let completed = reportGenerated; // Same as reportGenerated

            let paymentPending = await Pregen.countDocuments({ payment_status: "pending" });

            let paymentCompleted = await Pregen.countDocuments({ payment_status: "completed" });

            const summary = {
                total: total,
                paymentPending: paymentPending,
                paymentCompleted: paymentCompleted,
                reportGenerated: reportGenerated,
                completed: completed
            };

            return summary;
        } catch (err) {
            console.log("Error ====>>>", err);
            throw err;
        }
    }
}

export default LookupCodeService



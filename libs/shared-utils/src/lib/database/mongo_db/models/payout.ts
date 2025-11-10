//@ts-nocheck
import mongoose from "mongoose";

const payoutSchema = new mongoose.Schema(
  {
    id: { type: Number, unique: true },
    payment_transaction_id: { type: String, required: true},
    // paid_by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    amount: { 
      type: Number, 
      required: true,
      min: 0 
    },
    payment_type: { 
      type: String, 
      enum: ['NEFT', 'RTGS', 'UPI', 'CASH', 'CHEQUE', 'OTHER']
    },
    category: { 
      type: String,
      required: true
    },
    payment_status: { 
      type: String,
      required: true,
      default: 'NOT-PAID'
    },
    notes: { type: String },
    created_by_id: { type: Number },
  },
  { timestamps: true }
);

payoutSchema.pre("save", async function (next) {
  if (this.isNew) {
    try {
      const latestDocument = await this.constructor.findOne({}, {}, { sort: { id: -1 } });
      this.id = latestDocument ? latestDocument.id + 1 : 1;
    } catch (error) {
      return next(error);
    }
  }
  next();
});
  
const Payout = mongoose.model('Payout', payoutSchema);
export  { Payout};

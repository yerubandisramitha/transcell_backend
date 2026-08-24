//@ts-nocheck
import mongoose from "mongoose";

const payoutSchema = new mongoose.Schema(
  {
    id: { type: Number, unique: true },
    payment_transaction_id: { type: String, required: true},
    client_unique_id: { type: String },
    user_unique_id: { type: String },
    // paid_by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    amount: { 
      type: Number, 
      required: true,
      min: 0 
    },
    payment_type: { 
      type: String
    },
    payment_date: { 
      type: Date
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
    created_by_role: { type: String },
    payment_stage: { type: String },
    payment_receipt_link: { type: String },
    loan_id: { type: String },
    remarks: { type: String },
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

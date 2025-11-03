//@ts-nocheck
import mongoose from "mongoose";

const payoutSchema = new mongoose.Schema(
  {
    id: { type: Number, unique: true },
    transaction_id: { type: String, required: true, unique: true },
    date: { type: Date, required: true },
    paid_by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    amount: { 
      type: Number, 
      required: true,
      min: 0 
    },
    payment_type: { 
      type: String, 
      required: true,
      enum: ['NEFT', 'RTGS', 'UPI', 'CASH', 'CHEQUE', 'OTHER']
    },
    category: { 
      type: String,
      required: true
    },
    status: { 
      type: String,
      required: true,
      enum: ['PENDING', 'COMPLETED', 'FAILED', 'CANCELLED'],
      default: 'PENDING'
    },
    notes: { type: String },
    created_by: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    updated_by: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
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

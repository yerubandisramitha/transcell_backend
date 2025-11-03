//@ts-nocheck
import mongoose from "mongoose";

const salesExecutiveSchema = new mongoose.Schema(
  {
    id: { type: Number, unique: true },
    full_name: { type: String, required: true },
    chp_code: { type: String, required: true, unique: true },
    territory: { type: String, required: true },
    join_date: { type: Date, required: true },
    primary_phone: { type: String, required: true },
    alternative_phone: { type: String },
    email_address: { type: String, required: true, unique: true },
    address: {
      type: {
        full_address: { type: String, required: true },
        street_address: { type: String },
        city: { type: String },
        state: { type: String },
        postal_code: { type: String },
        country: { type: String }
      },
      required: true
    },

    // Mandatory identity fields
    aadhaar: { type: String, required: true },
    pan: { type: String, required: true },
    passport_photo: { type: String, required: true },

    is_active: { type: Boolean, default: true },

    created_by_id: { type: Number },
  },
  { timestamps: true }
);

salesExecutiveSchema.pre("save", async function (next) {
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

const SalesExecutive = mongoose.model('SalesExecutive', salesExecutiveSchema);
export default SalesExecutive;
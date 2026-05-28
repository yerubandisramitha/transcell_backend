//@ts-nocheck
import mongoose from "mongoose";

const OptionalAddressSchema = {
  street_no: { type: String },
  block: { type: String },
  area: { type: String },
  city: { type: String },
  state: { type: String },
  pincode: { type: String }
};

const mesenCollectionSchema = new mongoose.Schema(
  {
    id: { type: Number, unique: true },
    client_unique_id: { type: String },
    cell_unique_id: { type: String },

    cell_condition: { type: String },

    // Patient Demographics
    patient_name: { type: String },
    attender_name: { type: String },
    age: { type: String },
    gender: { type: String},
    contact_number: { type: String },
    address: { type: OptionalAddressSchema },

    // Recipient Details
    recipient_name: { type: String },
    recipient_contact: { type: String },
    recipient_address: { type: OptionalAddressSchema },

    // Hospital Details
    doctor_name: { type: String },
    hospital_name: { type: String },
    hospital_address: { type: OptionalAddressSchema },
    hospital_contact_no: { type: String },

    // Clinical
    diagnosis: { type: String },

    // Cells
    source_of_cells: { type: String },
    type_of_cells: { type: String },
    cost_per_one_million_cells: { type: Number },
    no_of_million_cells_required: { type: Number },
    total_cells: { type: Number },
    cost: { type: Number },

    // Payment & Dispatch
    mode_of_payment: { type: String},
    date_of_dispatch: { type: Date },
    mode_of_dispatch: { type: String },
    payment_transaction_datetime:{ type: Date },
    payment_transaction_id: { type: String },
    payment_transaction_receipt_url: { type: String },
    payment_status: { type: String},

    created_by_id: { type: Number },
    created_by_role: { type: String },
  },
  { timestamps: true }
);

mesenCollectionSchema.pre("save", async function (next) {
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

const MesenCollection = mongoose.model("mesen_collection", mesenCollectionSchema);

export { MesenCollection };
export default MesenCollection;

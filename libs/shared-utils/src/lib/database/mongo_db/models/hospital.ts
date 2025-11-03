//@ts-nocheck
import mongoose from "mongoose";


const hospitalSchema = new mongoose.Schema(
  {
    id: { type: Number, unique: true },
    hospital_name: { type: String, required: true },
    hospital_address: {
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
    departments: { type: String },
    doctor_name: { type: String, required: true },
    doctor_email: { type: String, required: true },
    doctor_mobile_number: { type: String, required: true },
    doctor_alternate_number: { type: String },

    hospital_email: { type: String, required: true },
    hospital_contact: { type: String, required: true },
    hospital_alternate_contact: { type: String },
 
    is_active: { type: Boolean, default: true },

    created_by_id: { type: Number },
  },
  { timestamps: true }
);

hospitalSchema.pre("save", async function (next) {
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

const Hospital = mongoose.model('Hospital', hospitalSchema);
export default Hospital;

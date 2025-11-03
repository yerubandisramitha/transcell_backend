//@ts-nocheck
import mongoose from "mongoose";
import mongoosePaginate from "mongoose-paginate-v2";


const hospitalSchema = new mongoose.Schema(
  {
    id: { type: Number, unique: true },
    hospital_name: { type: String, required: true },
    hospital_address: { type: String, required: true },
    departments: { type: String, required: true },
    doctor_name: { type: String, required: true },
    doctor_email: { type: String, required: true },
    
    // Hospital contact numbers
    hospital_primary_phone: { type: String, required: true },
    hospital_alternate_phone: { type: String },
    
    // Doctor contact numbers
    doctor_primary_phone: { type: String, required: true },
    doctor_alternate_phone: { type: String },
    
    hospital_email: { type: String, required: true },
    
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

hospitalSchema.index({ id: 1, createdAt: -1 });
hospitalSchema.plugin(mongoosePaginate);

const Hospital = mongoose.model('Hospital', hospitalSchema);
export default Hospital;

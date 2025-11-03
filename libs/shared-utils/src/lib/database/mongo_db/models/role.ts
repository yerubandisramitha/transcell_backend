//@ts-nocheck
import mongoose from "mongoose";

const roleSchema = new mongoose.Schema(
  {
    id: { type: Number, unique: true },
    name: { type: String },
    code: { type: String },
    description: { type: String },
    is_active: { type: Boolean },
    company_id: { type: String },
    created_by_id: { type: String },
    updated_by_id: { type: String }
  }, 
  { timestamps: true } // This will add createdAt and updatedAt automatically
);

roleSchema.pre("save", async function (next) {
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

const Role = mongoose.model('role', roleSchema);

export default Role;




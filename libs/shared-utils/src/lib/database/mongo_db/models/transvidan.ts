//@ts-nocheck
import mongoose from "mongoose";

const AddressSchema = {
    street_no: { type: String, required: true },
    block: { type: String, required: true },
    area: { type: String, required: true },
    city: { type: String, required: true },
    state: { type: String, required: true },
    pincode: { type: String, required: true }
};

const transvidanSchema = new mongoose.Schema(
    {
        id: { type: Number, unique: true },
        // Patient Details
        first_name: { type: String },
        middle_name: { type: String },
        last_name: { type: String, required: true },
        date_of_birth: { type: Date, required: true },
        age: { type: Number, required: true },
        mobile_number: { type: String, required: true },
        email: { type: String, required: true },
        gender: { type: String},
        address: { type: AddressSchema, required: true },

        // Nominee Details
        nominee_details: {
            type: {
                first_name: { type: String },
                middle_name: { type: String },
                last_name: { type: String, required: true },
                date_of_birth: { type: Date, required: true },
                contact_number: { type: String, required: true },
                email: { type: String, required: true },
                gender: { type: String },
                address: { type: AddressSchema, required: true },
                relationship_with_patient: { type: String, required: true }
            },
            required: true
        },

        // Hospital Details
        hospital_details: {
            type: {
                name: { type: String, required: true },
                doctor_name: { type: String, required: true },
                contact_number: { type: String, required: true },
                address: { type: AddressSchema, required: true }
            },
            required: true
        },

        // Doctor Details
        doctor_details: {
            type: {
                name: { type: String, required: true },
                mobile_number: { type: String },
                landline_number: { type: String },
                address: { type: AddressSchema, required: false }
            },
            required: false
        },

        // Attendant Details
        attendant_details: {
            type: {
                name: { type: String, required: true },
                contact_number: { type: String, required: true },
                relationship_with_patient: { type: String, required: true }
            },
            required: true
        },

        // Medical Information
        medical_information: {
            type: {
                patient_condition: { type: String, required: true },
                medical_records: { type: [String] },
            },
            required: true
        },

        // Donor Details
        donor_details: {
            type: {
                first_name: { type: String },
                middle_name: { type: String },
                last_name: { type: String, required: true },
                date_of_birth: { type: Date, required: true },
                contact_number: { type: String, required: true },
                email: { type: String, required: true },
                gender: { type: String },
                address: { type: AddressSchema, required: true },
                relationship_with_patient: { type: String, required: true }
            },
            required: true
        },

        // Part B - Additional Details
        doctor2_details: {
            type: {
                name: { type: String, required: true },
                mobile_number: { type: String, required: true },
                landline_number: { type: String },
                address: { type: AddressSchema, required: true }
            },
            required: true
        },
        hospital2_details: {
            type: {
                name: { type: String, required: true },
                contact_number: { type: String, required: true },
                address: { type: AddressSchema, required: true }
            },
            required: true
        },
        is_pickup_drop_same: { type: Boolean, required: true },
        pickup_address: { type: AddressSchema },

        // Terms and Status
        terms_accepted: { type: Boolean, required: true },
        consent_signature: { type: String },
        status: {type: String},
        submitted_at: { type: Date },

        // Metadata
        source: { type: String },
        enrollment_step: { type: String },
    },
    { timestamps: true }
);

transvidanSchema.pre("save", async function (next) {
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

const Transvidan = mongoose.model('transvidan', transvidanSchema);

export { Transvidan };
export default Transvidan;
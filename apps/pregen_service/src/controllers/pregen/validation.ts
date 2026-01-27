import { z } from 'zod';
import { apiResponse } from "@transcell-backend/shared-utils";

// const AddressSchema = z.object({
//     street_no: z.string().min(1, "Street number is required"),
//     block: z.string().min(1, "Block is required"),
//     area: z.string().min(1, "Area is required"),
//     city: z.string().min(1, "City is required"),
//     state: z.string().min(1, "State is required"),
//     pincode: z.string().regex(/^\d{6}$/, "Pincode must be exactly 6 digits")
// });

const OptionalAddressSchema = z.object({
    street_no: z.string().optional(),
    block: z.string().optional(),
    area: z.string().optional(),
    city: z.string().optional(),
    state: z.string().optional(),
    pincode: z.string().optional()
}).optional();

const MedicalDetailsSchema = z.object({
    has_chronic_disease: z.string().optional(),
    chronic_disease_when: z.string().optional(),
    chronic_diseases: z.array(z.string()).optional(),
    other_chronic_diseases: z.string().optional(),
    chronic_details: z.string().optional(),
    other_medical_info: z.string().optional()
});

const BiologicalDetailsSchema = z.object({
    has_genetic_testing: z.string().optional(),
    genetic_testing_age: z.string().optional(),
    genetic_testing_report_url: z.string().optional(),
    relative_genetic_testing: z.string().optional(),
    relative_genetic_relationship: z.string().optional()
});

const FamilyHistoryItemSchema = z.object({
    relationship: z.string().optional(),
    numbers: z.number().optional(),
    chronic_disease: z.string().optional(),
    age_at_diagnosis: z.number().optional(),
    current_age: z.number().optional(),
    age_at_death: z.number().optional()
});

const MedicalHistorySchema = z.object({
    present_complaints: z.string().optional(),
    past_medical_history: z.string().optional(),
    medications: z.string().optional(),
    past_surgery_history: z.string().optional(),
    family_health_history: z.string().optional(),
    allergies: z.string().optional(),
    diet_lifestyle: z.string().optional(),
    signature_url: z.string().optional()
});

const SampleCollectionSchema = z.object({
    sample_type: z.string().optional(),
    collection_date_time: z.string().optional(),
    collection_address: OptionalAddressSchema.optional(),
    storage_condition: z.string().optional()
});

const PregenSchema = z.object({
    first_name: z.string().optional(),
    middle_name: z.string().optional(),
    last_name: z.string().optional(),
    dob: z.string().optional(),
    gender: z.string().optional(),
    mobile_number: z.string().optional(),
    alternate_number: z.string().optional(),
    email: z.string().optional(),
    address: OptionalAddressSchema.optional(),
    medical_details: MedicalDetailsSchema.optional(),
    biological_details: BiologicalDetailsSchema.optional(),
    family_history: z.array(FamilyHistoryItemSchema).optional(),
    medical_history: MedicalHistorySchema.optional(),
    sample_collection: SampleCollectionSchema.optional(),
    omics_data_url: z.string().optional(),
    final_report_url: z.string().optional(),
    report_summary: z.string().optional(),
    source: z.string().optional(),
    enrollment_step: z.string().optional(),
    status: z.string().optional()
});

export default function validatePregen(req: any, res: any, next: any) {
    const result = PregenSchema.safeParse(req.body);
    if (!result.success) {
        const issues = result?.error?.issues || [];
        return res.status(500).json(apiResponse.FAILURE_RESP({}, issues, "Validation Failed"))
    }
    return next();
}

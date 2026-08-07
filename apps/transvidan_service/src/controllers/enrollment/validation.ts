import { z } from 'zod';
import { apiResponse } from "@transcell-backend/shared-utils";

const OptionalAddressSchema = z.object({
    street_no: z.string().optional(),
    block: z.string().optional(),
    area: z.string().optional(),
    city: z.string().optional(),
    state: z.string().optional(),
    pincode: z.string().optional()
}).optional();

const NomineeDetailsSchema = z.object({
    first_name: z.string().optional(),
    middle_name: z.string().optional(),
    last_name: z.string().optional(),
    date_of_birth: z.string().optional(),
    contact_number: z.string().optional(),
    email: z.string().optional(),
    gender: z.string().optional(),
    address: OptionalAddressSchema.optional(),
    relationship_with_patient: z.string().optional()
});

const HospitalDetailsSchema = z.object({
    name: z.string().optional(),
    doctor_name: z.string().optional(),
    contact_number: z.string().optional(),
    address: OptionalAddressSchema.optional()
});

const DoctorDetailsSchema = z.object({
    name: z.string().optional(),
    mobile_number: z.string().optional(),
    landline_number: z.string().optional(),
    address: OptionalAddressSchema
});

const AttendantDetailsSchema = z.object({
    name: z.string().optional(),
    contact_number: z.string().optional(),
    relationship_with_patient: z.string().optional()
});

const MedicalInformationSchema = z.object({
    patient_condition: z.string().optional(),
    medical_records: z.array(z.string()).optional()
});

const DonorDetailsSchema = z.object({
    first_name: z.string().optional(),
    middle_name: z.string().optional(),
    last_name: z.string().optional(),
    date_of_birth: z.string().optional(),
    contact_number: z.string().optional(),
    email: z.string().optional(),
    gender: z.string().optional(),
    address: OptionalAddressSchema.optional(),
    relationship_with_patient: z.string().optional()
});

const EnrollmentSchema = z.object({
    first_name: z.string().optional(),
    middle_name: z.string().optional(),
    last_name: z.string().optional(),
    date_of_birth: z.string().optional(),
    age: z.number().optional(),
    mobile_number: z.string().optional(),
    email: z.string().optional(),
    gender: z.string().optional(),
    address: OptionalAddressSchema.optional(),
    nominee_details: NomineeDetailsSchema.optional(),
    hospital_details: HospitalDetailsSchema.optional(),
    doctor_details: DoctorDetailsSchema.optional(),
    attendant_details: AttendantDetailsSchema.optional(),
    medical_information: MedicalInformationSchema.optional(),
    donor_details: DonorDetailsSchema.optional(),
    doctor2_details: DoctorDetailsSchema.optional(),
    hospital2_details: HospitalDetailsSchema.optional(),
    is_pickup_drop_same: z.boolean().optional(),
    pickup_address: OptionalAddressSchema.optional(),
    terms_accepted: z.boolean().optional(),
    status: z.string().optional(),
    submitted_at: z.string().optional(),
    source: z.string().optional(),
    enrollment_step: z.string().optional(),
    service_required: z.string().optional(),
});

export default function validateEnrollment(req: any, res: any, next: any) {
    const result = EnrollmentSchema.safeParse(req.body);
    if (!result.success) {
        const issues = result?.error?.issues || [];
        return res.status(500).json(apiResponse.FAILURE_RESP({}, issues, "Validation Failed"))
    }
    return next();
}

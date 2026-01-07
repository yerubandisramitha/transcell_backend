import { z } from 'zod';
import { apiResponse } from "@transcell-backend/shared-utils";

const AddressSchema = z.object({
    street_no: z.string().optional(),
    block: z.string().optional(),
    area: z.string().optional(),
    city: z.string().optional(),
    state: z.string().optional(),
    pincode: z.string().optional()
});

const DocumentsDetailsSchema = z.object({
    aadhaar_father: z.string().optional(),
    aadhaar_mother: z.string().optional(),
    photo_father: z.string().optional(),
    photo_mother: z.string().optional(),
});

const ClientPartySchema = z.object({
    client_title: z.string().optional(),
    client_full_name: z.string().optional(),
    relation_title: z.string().optional(),
    relation_name: z.string().optional(),
    residence: z.string().optional(),
    city: z.string().optional(),
    state: z.string().optional()
});

const MotherDetailsSchema = z.object({
    client_name: z.string().optional(),
    surname: z.string().optional(),
    expected_delivery_date: z.string().optional(),
    occupation: z.string().optional(),
    telephone_res: z.string().optional(),
    work_phone: z.string().optional(),
    cell_phone_1: z.string().optional(),
    cell_phone_2: z.string().optional(),
    email_1: z.string().optional(),
    email_2: z.string().optional(),
    scheduled_cesarean: z.string().optional(),
    multiple_births: z.string().optional(),
    multiple_births_specify: z.string().optional(),
    permanent_address: AddressSchema.optional(),
    id_proof: z.boolean().optional(),
    address_proof: z.boolean().optional(),
    id_proof_copy: z.string().optional(),
    address_proof_copy: z.string().optional()
});

const FatherDetailsSchema = z.object({
    first_name: z.string().optional(),
    middle_name: z.string().optional(),
    surname: z.string().optional(),
    occupation: z.string().optional(),
    telephone_res: z.string().optional(),
    work_phone: z.string().optional(),
    cell_phone: z.string().optional(),
    email_1: z.string().optional(),
    email_2: z.string().optional()
});

const DeliveryDetailsSchema = z.object({
    hospital_name: z.string().optional(),
    hospital_location: z.string().optional(),
    contact_no: z.string().optional(),
    doctor_name: z.string().optional(),
    doctor_phone: z.string().optional()
});

const HealthQuestionnaireSchema = z.object({
    feeling_healthy_today: z.string().optional(),
    complications_this_pregnancy: z.string().optional(),
    complications_other_pregnancy: z.string().optional(),
    prior_health_issues: z.string().optional(),
    maternal_medications: z.string().optional(),
    donor_conception: z.string().optional(),
    previous_cord_blood_attempt: z.string().optional(),
    received_growth_hormones: z.string().optional(),
    aware_of_cord_stem_cell: z.string().optional(),
    blood_disorder: z.string().optional(),
    seizures: z.string().optional(),
    malaria_rabies: z.string().optional(),
    blood_donor_refused: z.string().optional(),
    infections_or_surgery: z.string().optional(),
    hepatitis_jaundice: z.string().optional(),
    hla_typed: z.string().optional(),
    hiv_test: z.string().optional(),
    aids_complications: z.string().optional(),
    explanations: z.string().optional()
});

const SignaturesSchema = z.object({
    mother_name: z.string().optional(),
    mother_signature: z.string().optional(),
    mother_signature_date: z.string().optional(),
    father_name: z.string().optional(),
    father_signature: z.string().optional(),
    father_signature_date: z.string().optional()
});

const MemorandumOfUnderstandingSchema = z.object({
    agreement_date: z.string().optional(),
    agreement_name1: z.string().optional(),
    agreement_name2: z.string().optional(),
    residence: z.string().optional(),
    city: z.string().optional(),
    state: z.string().optional()
});

const ConsentAcknowledgementsSchema = z.object({
    understand_storage: z.boolean().optional(),
    understand_future_disease_uncertain: z.boolean().optional(),
    consent_maternal_blood: z.boolean().optional(),
    understand_ineligibility_risk: z.boolean().optional(),
    understand_no_guarantee: z.boolean().optional(),
    understand_no_discomfort: z.boolean().optional(),
    understand_kit_return: z.boolean().optional(),
    understand_sample_rejection: z.boolean().optional(),
    understand_physician_decision: z.boolean().optional(),
    understand_rights_to_sample: z.boolean().optional(),
    agree_to_pay_fees: z.boolean().optional(),
    understand_limited_liability: z.boolean().optional(),
    agree_to_terms: z.boolean().optional()
});

export const AgreementDetailsSchema = z.object({
    agreement_date: z.string().optional(),
    client_party: ClientPartySchema.optional(),
    mother_details: MotherDetailsSchema.optional(),
    father_details: FatherDetailsSchema.optional(),
    delivery_details: DeliveryDetailsSchema.optional(),
    health_questionnaire: HealthQuestionnaireSchema.optional(),
    signatures: SignaturesSchema.optional(),
    memorandum_of_understanding: MemorandumOfUnderstandingSchema.optional(),
    consent_acknowledgements: ConsentAcknowledgementsSchema.optional()
});

const ParamedicSchema = z.object({
    delivery_date: z.string().optional(),
    hospital_name: z.string().optional(),
    paramedic_name: z.string().optional(),
    contact_number_1: z.string().optional(),
    contact_number_2: z.string().optional(),
    doctor_name: z.string().optional(),
    hospital_location: z.string().optional(),
    kitbox_number: z.string().optional(),
    obstetrician_name: z.string().optional(),
    sample_dispatch_method: z.string().optional(),
    sample_dispatch_details: z.string().optional(),
    sms_sent: z.boolean().optional()
});

const SampleCollectionSchema = z.object({
    date_of_delivery: z.string().optional(),
    time_of_delivery: z.string().optional(),
    time_interval: z.string().optional(),
    nature_of_delivery: z.string().optional(),
    nature_of_collection: z.string().optional(),
    sex_of_baby: z.string().optional(),
    baby_weight: z.string().optional(),
    hostpital_name: z.string().optional(),
    hospital_city: z.string().optional(),
    obstretician_name: z.string().optional(),
});

const TechnicalProcessingSchema = z.object({
    cd34_cell_count: z.string().optional(),
    cd34_viability: z.string().optional(),
    cryopreservation_date: z.string().optional(),
    cryopreservation_expiry: z.string().optional(),
    hiv_test: z.string().optional(),
    hbsag_test: z.string().optional(),
    hcv_test: z.string().optional(),
    vdrl_test: z.string().optional(),
    cmv_igm_test: z.string().optional(),
    lepto_igm_test: z.string().optional(),
    htlv_test: z.string().optional(),
    malaria_test: z.string().optional(),
    pre_sterility_test: z.string().optional(),
    post_sterility_test: z.string().optional(),
    total_cell_count: z.string().optional(),
    collected_volume: z.string().optional(),
    final_storage_volume: z.string().optional(),
    storage_plan: z.string().optional(),
    storage_tank_no: z.string().optional(),
    storage_quadrant_no: z.string().optional(),
    storage_frame_no: z.string().optional(),
    storage_slot_no: z.string().optional(),
    report_generated: z.boolean().optional(),
    // Sample reception fields
    sample_received_date_time: z.string().optional(),
    received_by: z.string().optional(),
    source_received_by: z.string().optional(),
    kitbox_temperature: z.string().optional(),
    // Contents fields
    blood_bag: z.boolean().optional(),
    gel_packs: z.boolean().optional(),
    cord_tissue: z.boolean().optional(),
    maternal_blood: z.boolean().optional(),
    checklist_duly_filled: z.boolean().optional(),
    sample_status: z.enum(['accepted', 'rejected']).optional(),
});

const ScellcareLeadSchema = z.object({
    client_unique_id: z.string().optional(),
    mother_name: z.string().optional(),
    mother_dob: z.string().optional(),
    mother_age: z.string().optional(),
    father_name: z.string().optional(),
    father_dob: z.string().optional(),
    father_age: z.string().optional(),
    contact_number: z.string().optional(),
    alternate_contact: z.string().optional(),
    email: z.string().optional(),
    address: AddressSchema.optional(),
    delivery_due_date: z.string().optional(),
    hospital_info: z.any().optional(),
    lead_type: z.enum(['in-person', 'social-media', 'referral', 'other']).optional(),
    tele_calling_required: z.enum(['yes', 'no']).optional(),
    enrollment_date: z.string().optional(),
    remarks: z.string().optional(),
    
    call_outcome: z.string().optional(),
    follow_up_date: z.string().optional(),
    assigned_sales_executive: z.number().optional(),
    appointment_date: z.string().optional(),
    appointment_time: z.string().optional(),
    appointment_address: AddressSchema.optional(),
    call_remarks: z.string().optional(),


    payment_package: z.string().optional(),
    package_amount: z.number().optional(),
    package_amount_requested: z.number().optional(),
    final_payment_amount: z.number().optional(),

    amount_approval_status: z.string().optional(),
    amount_approval_date: z.any().optional(),
    amount_rejected_date: z.any().optional(),
    amount_rejected_reason: z.string().optional(),

    amount_approved_by: z.number().optional(),
    amount_rejected_by: z.number().optional(),

    payment_type: z.string().optional(),
    payment_status: z.string().optional(),
    remaining_amount: z.number().optional(),


    
    documents: DocumentsDetailsSchema.optional(),

    agreement_date: z.string().optional(),
    agreement_mother_details: MotherDetailsSchema.optional(),
    agreement_father_details: FatherDetailsSchema.optional(),
    agreement_delivery_details: DeliveryDetailsSchema.optional(),
    agreement_health_questionnaire: HealthQuestionnaireSchema.optional(),
    agreement_signatures: SignaturesSchema.optional(),
    agreement_client_party: ClientPartySchema.optional(),
    
    paramedic_details: ParamedicSchema.optional(),
    sample_collection: SampleCollectionSchema.optional(),
    sample_collection_date: z.string().optional(),
    sample_processed_date: z.string().optional(),
    sample_received_date: z.string().optional(),
    technical_processing: TechnicalProcessingSchema.optional(),
    technical_report_link: z.string().optional(),
    is_client_downloaded_technical_report: z.boolean().optional(),
    is_client_downloaded_agreement_pdf: z.boolean().optional(),
    status: z.string().optional(),
    created_at: z.any().optional(),
    updated_at: z.any().optional(),
});

export default function validateScellcareLead(req: any, res: any, next: any) {
    const result = ScellcareLeadSchema.safeParse(req.body);
    if (!result.success) {
        const issues = result?.error?.issues || [];
        return res.status(500).json(apiResponse.FAILURE_RESP({}, issues, "Validation Failed"))
    }
    return next();
}
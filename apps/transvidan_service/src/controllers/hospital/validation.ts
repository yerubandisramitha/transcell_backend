import { z } from "zod";

export const createHospitalSchema = z.object({
  hospital_name: z.string().min(1, "Hospital name is required"),
  hospital_address: z.object({
    street_no: z.string().optional(),
    block: z.string().optional(),
    area: z.string().optional(),
    city: z.string().optional(),
    state: z.string().optional(),
    postal_code: z.string().optional(),
    full_address: z.string().optional(),
  }),
  departments: z.string().optional(),
  doctor_name: z.string().optional(),
  doctor_email: z.string().optional().refine((val) => !val || val === "" || z.string().email().safeParse(val).success, {
    message: "Invalid doctor email format"
  }),

  hospital_primary_phone: z.string().optional().refine((val) => !val || val === "" || (val.length >= 10 && /^\d+$/.test(val)), {
    message: "Hospital primary phone must be at least 10 digits"
  }),
  hospital_alternate_phone: z.string().optional(),

  doctor_primary_phone: z.string().optional().refine((val) => !val || val === "" || (val.length >= 10 && /^\d+$/.test(val)), {
    message: "Doctor primary phone must be at least 10 digits"
  }),
  doctor_alternate_phone: z.string().optional(),

  hospital_email: z.string().email("Hospital email is required and must be valid"),
  isAdminCreated: z.boolean().optional(),
  cd34_actual_amount: z.number().optional(),
  cd34_final_amount: z.number().optional(),
  tcr_actual_amount: z.number().optional(),
  tcr_final_amount: z.number().optional(),
  nano_100ml_amount: z.number().optional(),
  nano_additional_amount: z.number().optional(),
  micro_100ml_amount: z.number().optional(),
  micro_additional_amount: z.number().optional(),
  mini_100ml_amount: z.number().optional(),
  mini_additional_amount: z.number().optional(),
  medium_100ml_amount: z.number().optional(),
  medium_additional_amount: z.number().optional(),
  large_100ml_amount: z.number().optional(),
  large_additional_amount: z.number().optional(),
  excel_100ml_amount: z.number().optional(),
  excel_additional_amount: z.number().optional(),
  extra_100ml_amount: z.number().optional(),
  extra_additional_amount: z.number().optional(),
  whole_genome_amount: z.number().optional(),
  condition_specific_amount: z.number().optional(),
  paediatric_panel_amount: z.number().optional(),
});

export const updateHospitalSchema = z.object({
  hospital_name: z.string().optional(),
  hospital_address: z.object({
    street_no: z.string().optional(),
    block: z.string().optional(),
    area: z.string().optional(),
    city: z.string().optional(),
    state: z.string().optional(),
    postal_code: z.string().optional(),
    full_address: z.string().optional(),
  }).optional(),
  departments: z.string().optional(),
  doctor_name: z.string().optional(),
  doctor_email: z.string().optional().refine((val) => !val || val === "" || z.string().email().safeParse(val).success, {
    message: "Invalid doctor email format"
  }),

  hospital_primary_phone: z.string().optional().refine((val) => !val || val === "" || (val.length >= 10 && /^\d+$/.test(val)), {
    message: "Hospital primary phone must be at least 10 digits"
  }),
  hospital_alternate_phone: z.string().optional(),

  doctor_primary_phone: z.string().optional().refine((val) => !val || val === "" || (val.length >= 10 && /^\d+$/.test(val)), {
    message: "Doctor primary phone must be at least 10 digits"
  }),
  doctor_alternate_phone: z.string().optional(),

  hospital_email: z.string().optional().refine((val) => !val || val === "" || z.string().email().safeParse(val).success, {
    message: "Invalid email format"
  }),
  is_active: z.boolean().optional(),
  cd34_actual_amount: z.number().optional(),
  cd34_final_amount: z.number().optional(),
  tcr_actual_amount: z.number().optional(),
  tcr_final_amount: z.number().optional(),
  nano_100ml_amount: z.number().optional(),
  nano_additional_amount: z.number().optional(),
  micro_100ml_amount: z.number().optional(),
  micro_additional_amount: z.number().optional(),
  mini_100ml_amount: z.number().optional(),
  mini_additional_amount: z.number().optional(),
  medium_100ml_amount: z.number().optional(),
  medium_additional_amount: z.number().optional(),
  large_100ml_amount: z.number().optional(),
  large_additional_amount: z.number().optional(),
  excel_100ml_amount: z.number().optional(),
  excel_additional_amount: z.number().optional(),
  extra_100ml_amount: z.number().optional(),
  extra_additional_amount: z.number().optional(),
  whole_genome_amount: z.number().optional(),
  condition_specific_amount: z.number().optional(),
  paediatric_panel_amount: z.number().optional(),
  mesen_autologous_amount: z.number().optional(),
  mesen_allogenic_amount: z.number().optional(),
});

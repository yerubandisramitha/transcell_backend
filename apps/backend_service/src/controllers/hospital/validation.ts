import { z } from "zod";

export const createHospitalSchema = z.object({
  hospital_name: z.string().min(1, "Hospital name is required"),
  hospital_address: z.string().min(1, "Hospital address is required"),
  departments: z.string().min(1, "Departments are required"),
  doctor_name: z.string().min(1, "Doctor name is required"),
  doctor_email: z.string().email("Valid doctor email is required"),
  
  hospital_primary_phone: z.string().min(10, "Hospital primary phone is required"),
  hospital_alternate_phone: z.string().optional(),
  
  doctor_primary_phone: z.string().min(10, "Doctor primary phone is required"),
  doctor_alternate_phone: z.string().optional(),
  
  hospital_email: z.string().email("Valid hospital email is required"),
});

export const updateHospitalSchema = z.object({
  hospital_name: z.string().optional(),
  hospital_address: z.string().optional(),
  departments: z.string().optional(),
  doctor_name: z.string().optional(),
  doctor_email: z.string().email().optional(),
  
  hospital_primary_phone: z.string().optional(),
  hospital_alternate_phone: z.string().optional(),
  
  doctor_primary_phone: z.string().optional(),
  doctor_alternate_phone: z.string().optional(),
  
  hospital_email: z.string().email().optional(),
  is_active: z.boolean().optional(),
});

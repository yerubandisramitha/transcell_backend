import { z } from "zod";

export const createSalesExecutiveSchema = z.object({
  full_name: z.string().min(1, "Full name is required"),
  chp_code: z.string().min(1, "CHP Code is required"),
  territory: z.string().min(1, "Territory is required"),
  join_date: z.string().or(z.date()).transform(val => new Date(val)),
  primary_phone: z.string().min(10, "Primary phone is required"),
  alternative_phone: z.string().optional(),
  email_address: z.string().email("Valid email address is required"),
  
  address: z.object({
    street_no: z.string().optional(),
    block: z.string().optional(),
    area: z.string().optional(),
    city: z.string().min(1, "City is required"),
    state: z.string().min(1, "State is required"),
    postal_code: z.string().min(1, "Pincode is required"),
    country: z.string().default("India"),
    full_address: z.string().optional(),
  }),
  
  aadhaar: z.string().min(12, "Aadhaar number is required (12 digits)"),
  pan: z.string().min(10, "PAN number is required (10 characters)"),
  passport_photo: z.string().min(1, "Passport size photograph is required"),
  payment_packages: z.object({
    emerald: z.number().optional(),
    sapphire: z.number().optional(),
    diamond: z.number().optional(),
  }).optional(),
});

export const updateSalesExecutiveSchema = z.object({
  full_name: z.string().optional(),
  chp_code: z.string().optional(),
  territory: z.string().optional(),
  join_date: z.string().or(z.date()).transform(val => new Date(val)).optional(),
  primary_phone: z.string().optional(),
  alternative_phone: z.string().optional(),
  email_address: z.string().email().optional(),
  profile_image: z.string().optional(),
  
  address: z.object({
    street_no: z.string().optional(),
    block: z.string().optional(),
    area: z.string().optional(),
    city: z.string().optional(),
    state: z.string().optional(),
    postal_code: z.string().optional(),
    country: z.string().default("India"),
    full_address: z.string().optional(),
  }).optional(),
  
  aadhaar: z.string().optional(),
  pan: z.string().optional(),
  passport_photo: z.string().optional(),
  
  is_active: z.boolean().optional(),
  payment_packages: z.object({
    emerald: z.number().optional(),
    sapphire: z.number().optional(),
    diamond: z.number().optional(),
  }).optional(),
});

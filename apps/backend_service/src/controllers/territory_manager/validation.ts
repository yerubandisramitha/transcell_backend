import { z } from "zod";

export const createTerritoryManagerSchema = z.object({
  name: z.string().min(1, "Name is required"),
  unique_id: z.string().optional(),
  mobile_number: z.string().min(1, "Mobile number is required"),
  email: z.string().email("Valid email is required"),
  address: z.object({
    street_no: z.string().optional(),
    block: z.string().optional(),
    area: z.string().optional(),
    city: z.string().optional(),
    state: z.string().optional(),
    postal_code: z.string().optional(),
    full_address: z.string().optional(),
  }).optional(),
  assigned_sales_executives: z.array(z.number()).optional(),
  created_by_role: z.string().optional(),
});

export const updateTerritoryManagerSchema = z.object({
  name: z.string().optional(),
  unique_id: z.string().optional(),
  mobile_number: z.string().optional(),
  email: z.string().email("Valid email is required").optional(),
  address: z.object({
    street_no: z.string().optional(),
    block: z.string().optional(),
    area: z.string().optional(),
    city: z.string().optional(),
    state: z.string().optional(),
    postal_code: z.string().optional(),
    full_address: z.string().optional(),
  }).optional(),
  assigned_sales_executives: z.array(z.number()).optional(),
  is_active: z.boolean().optional(),
});

import { z } from "zod";

export const createInventorySchema = z.object({
  name: z.string().min(1, "Name is required"),
  mobile: z.string().min(10, "Mobile number is required (10 digits)"),
  email: z.string().email("Valid email address is required"),
  feedback: z.string().min(1, "Feedback is required"),
  role: z.string().min(1, "Role is required"),
});

export const updateInventorySchema = z.object({
  name: z.string().optional(),
  mobile: z.string().optional(),
  email: z.string().email().optional(),
  feedback: z.string().optional(),
  role: z.string().optional(),
  is_active: z.boolean().optional(),
});

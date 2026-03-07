import { z } from 'zod';
import { apiResponse } from '@transcell-backend/shared-utils';

const OptionalAddressSchema = z
  .object({
    street_no: z.string().optional(),
    block: z.string().optional(),
    area: z.string().optional(),
    city: z.string().optional(),
    state: z.string().optional(),
    pincode: z.string().optional()
  })
  .optional();

const MesenCollectionSchema = z.object({
  patient_name: z.string().optional(),
  attender_name: z.string().optional(),
  gender: z.string().optional(),
  age: z.number().optional(),
  contact_number: z.string().optional(),
  address: OptionalAddressSchema,

  doctor_name: z.string().optional(),
  hospital_name: z.string().optional(),
  hospital_address: OptionalAddressSchema,
  hospital_contact_no: z.string().optional(),

  diagnosis: z.string().optional(),

  source_of_cells: z.string().optional(),
  type_of_cells: z.string().optional(),
  cost_per_one_million_cells: z.number().optional(),
  no_of_million_cells_required: z.number().optional(),
  total_cells: z.number().optional(),
  cost: z.number().optional(),

  mode_of_payment: z.enum(['CASH', 'ONLINE']).optional(),
  date_of_dispatch: z.union([z.string(), z.date()]).optional()
});

export default function validateMesenCollection(req: any, res: any, next: any) {
  const result = MesenCollectionSchema.safeParse(req.body);
  if (!result.success) {
    const issues = result?.error?.issues || [];
    return res.status(500).json(apiResponse.FAILURE_RESP({}, issues, 'Validation Failed'));
  }
  return next();
}

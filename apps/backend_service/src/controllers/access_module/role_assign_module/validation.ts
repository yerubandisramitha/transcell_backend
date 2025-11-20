import { z } from 'zod';
import { apiResponse } from "@transcell-backend/shared-utils";

const LookupCodeSchema = z.object({
    lookup_type: z.string().optional(),
    lookup_code: z.string().optional(),
    display_name: z.string().optional(),
    is_enabled: z.boolean().optional(),
    description: z.string().optional(),
});

export default function validateLookupCode(req: any, res: any, next: any) {
    const result:any = LookupCodeSchema.safeParse(req.body);
    if (!result.success) {
        const issues = result?.error?.issues || [];
        return res.status(500).json(apiResponse.FAILURE_RESP({}, issues, "Validation Failed"))
    }
    return next();
}
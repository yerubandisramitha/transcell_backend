import { z } from 'zod';
import { apiResponse } from "@transcell-backend/shared-utils";

const FileUploadSchema = z.object({
    filetype: z.string().optional(),
    module: z.string().optional(),
    base64_data: z.string().optional(),
    extension: z.string().optional(),

});

export default function validateFileUpload(req: any, res: any, next: any) {
    const result:any = FileUploadSchema.safeParse(req.body);
    if (!result.success) {
        const issues = result?.error?.issues || [];
        return res.status(500).json(apiResponse.FAILURE_RESP({}, issues, "Validation Failed"))
    }
    return next();
}
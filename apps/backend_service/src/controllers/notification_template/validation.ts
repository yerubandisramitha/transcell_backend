import { z } from 'zod';
import { apiResponse } from "@transcell-backend/shared-utils";

const NotificationTemplateSchema = z.object({
    template_category: z.string().optional(),
    subject: z.string().optional(),
    description: z.string().optional(),
    sms_description: z.string().optional(),
    user_type_id: z.number().optional(),
    user_type: z.string().optional(),
    message_type: z.string().optional(),
    sms_template_id: z.string().optional(),
    email_template_id: z.string().optional(),
    created_by_id: z.number().optional(),
    created_by: z.string().optional(),
    updated_by_id: z.number().optional(),
    updated_by: z.string().optional(),
    company_id: z.number().optional(),
    company_details: z.string().optional(),
    is_active: z.boolean().optional(),
});

export const createNotificationTemplateSchema = NotificationTemplateSchema.extend({
    template_category: z.string().min(1, "Template category is required").optional(),
});

export const updateNotificationTemplateSchema = NotificationTemplateSchema.partial();

export default function validateNotificationTemplate(req: any, res: any, next: any) {
    const result = NotificationTemplateSchema.safeParse(req.body);
    if (!result.success) {
        const issues = result?.error?.issues || [];
        return res.status(400).json(apiResponse.FAILURE_RESP({}, issues, "Validation Failed"))
    }
    return next();
}
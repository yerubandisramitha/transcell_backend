import { z } from "zod";

export const createUserServerSettingsSchema = z.object({
  code: z.string().min(1, "Code is required"),
  logo: z.string().optional(),
  name: z.string().min(1, "Name is required"),
  setting_type_id: z.number().optional(),
  description: z.string().optional(),
  redirection_link: z.string().optional(),
  sections: z.array(z.object({
    section_sequence: z.number(),
    section_key: z.string(),
    section_name: z.string(),
    section_description: z.string(),
    fields: z.array(z.object({
      field_sequence: z.number(),
      field_key: z.string(),
      field_name: z.string(),
      env_key: z.string(),
      placeholder: z.string(),
      field_type: z.string(),
      is_mandatory: z.boolean().default(false),
      is_editable: z.boolean().default(true),
      allowed_values: z.array(z.any()).optional(),
      value: z.any().optional()
    }))
  })).optional(),
  company_id: z.number().optional(),
  status: z.string().optional(),
  documentation_link: z.string().optional(),
  banner_url: z.string().optional(),
  tag_text: z.string().optional()
});

export const updateUserServerSettingsSchema = z.object({
  code: z.string().optional(),
  logo: z.string().optional(),
  name: z.string().optional(),
  setting_type_id: z.number().optional(),
  description: z.string().optional(),
  redirection_link: z.string().optional(),
  sections: z.array(z.object({
    section_sequence: z.number(),
    section_key: z.string(),
    section_name: z.string(),
    section_description: z.string(),
    fields: z.array(z.object({
      field_sequence: z.number(),
      field_key: z.string(),
      field_name: z.string(),
      env_key: z.string(),
      placeholder: z.string(),
      field_type: z.string(),
      is_mandatory: z.boolean().default(false),
      is_editable: z.boolean().default(true),
      allowed_values: z.array(z.any()).optional(),
      value: z.any().optional()
    }))
  })).optional(),
  company_id: z.number().optional(),
  is_active: z.boolean().optional(),
  status: z.string().optional(),
  documentation_link: z.string().optional(),
  banner_url: z.string().optional(),
  tag_text: z.string().optional()
});

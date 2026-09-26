import { z } from "zod";

const statusEnum = z.enum([
  "NOT_APPLIED",
  "APPLIED",
  "ASSESSMENT",
  "INTERVIEW",
  "OFFER",
  "REJECTED",
]);

const applicationMethodEnum = z.enum(["EMAIL", "FORM"]);

export const createJobApplicationSchema = z.object({
  companyName: z.string().min(1, "Company name is required").max(150),
  role: z.string().min(1, "Role is required").max(150),
  jobUrl: z.url("Enter a valid URL").max(500).optional(),
  description: z.string().max(10000).optional(),
  status: statusEnum.optional(),
  appliedDate: z.coerce.date().optional(),
  applicationMethod: applicationMethodEnum.nullable().optional(),
  deadline: z.coerce.date().nullable().optional(),
});

export const updateJobApplicationSchema = z.object({
  companyName: z.string().min(1).max(150).optional(),
  role: z.string().min(1).max(150).optional(),
  jobUrl: z.url("Enter a valid URL").max(500).nullable().optional(),
  description: z.string().max(10000).nullable().optional(),
  status: statusEnum.optional(),
  appliedDate: z.coerce.date().optional(),
  applicationMethod: applicationMethodEnum.nullable().optional(),
  deadline: z.coerce.date().nullable().optional(),
});

export type CreateJobApplicationInput = z.infer<typeof createJobApplicationSchema>;
export type UpdateJobApplicationInput = z.infer<typeof updateJobApplicationSchema>;

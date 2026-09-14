import { z } from "zod";

export const captureJobLeadSchema = z.object({
  rawText: z.string().trim().min(10, "Paste a bit more of the post").max(5000),
  sourceUrl: z.url("Invalid URL").max(500).optional(),
});

export const promoteJobLeadSchema = z.object({
  companyName: z.string().trim().min(1, "Company name is required").max(150),
  role: z.string().trim().min(1, "Role is required").max(150),
  jobUrl: z.url("Enter a valid URL").max(500).optional(),
  deadline: z.coerce.date().nullable().optional(),
});

export type CaptureJobLeadInput = z.infer<typeof captureJobLeadSchema>;
export type PromoteJobLeadInput = z.infer<typeof promoteJobLeadSchema>;

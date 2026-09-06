import { z } from "zod";

export const assistantQuerySchema = z.object({
  question: z.string().trim().min(1, "Ask a question").max(500, "Question is too long"),
  month: z.coerce.number().int().min(1).max(12),
  year: z.coerce.number().int().min(2000).max(2100),
});

export type AssistantQueryInput = z.infer<typeof assistantQuerySchema>;

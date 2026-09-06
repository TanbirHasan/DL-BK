import { z } from "zod";

export const createIncomeSchema = z.object({
  amount: z.coerce.number().positive("Amount must be greater than 0"),
  source: z.string().trim().min(1, "Source is required").max(100),
  note: z.string().max(200).optional(),
  date: z.coerce.date(),
});

export const updateIncomeSchema = z.object({
  amount: z.coerce.number().positive("Amount must be greater than 0").optional(),
  source: z.string().trim().min(1, "Source is required").max(100).optional(),
  note: z.string().max(200).optional(),
  date: z.coerce.date().optional(),
});

export type CreateIncomeInput = z.infer<typeof createIncomeSchema>;
export type UpdateIncomeInput = z.infer<typeof updateIncomeSchema>;

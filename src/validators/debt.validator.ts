import { z } from "zod";

export const createDebtSchema = z.object({
  personName: z.string().min(1, "Name is required").max(100),
  direction: z.enum(["LENT", "BORROWED"]),
  amount: z.coerce.number().positive("Amount must be greater than 0"),
  note: z.string().max(200).optional(),
  date: z.coerce.date(),
});

export const updateDebtSchema = z.object({
  personName: z.string().min(1).max(100).optional(),
  direction: z.enum(["LENT", "BORROWED"]).optional(),
  amount: z.coerce.number().positive("Amount must be greater than 0").optional(),
  note: z.string().max(200).optional(),
  date: z.coerce.date().optional(),
  isSettled: z.boolean().optional(),
});

export type CreateDebtInput = z.infer<typeof createDebtSchema>;
export type UpdateDebtInput = z.infer<typeof updateDebtSchema>;

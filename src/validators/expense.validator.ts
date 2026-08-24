import { z } from "zod";

export const createExpenseSchema = z.object({
  amount: z.coerce.number().positive("Amount must be greater than 0"),
  note: z.string().max(200).optional(),
  date: z.coerce.date(),
  categoryId: z.uuid("Invalid category"),
});

export const updateExpenseSchema = z.object({
  amount: z.coerce.number().positive("Amount must be greater than 0").optional(),
  note: z.string().max(200).optional(),
  date: z.coerce.date().optional(),
  categoryId: z.uuid("Invalid category").optional(),
});

export type CreateExpenseInput = z.infer<typeof createExpenseSchema>;
export type UpdateExpenseInput = z.infer<typeof updateExpenseSchema>;

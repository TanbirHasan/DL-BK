import { z } from "zod";

const frequencyEnum = z.enum(["DAILY", "WEEKLY", "MONTHLY", "YEARLY"]);

export const createRecurringExpenseSchema = z.object({
  amount: z.coerce.number().positive("Amount must be greater than 0"),
  note: z.string().max(200).optional(),
  categoryId: z.uuid("Invalid category"),
  frequency: frequencyEnum,
  startDate: z.coerce.date(),
  endDate: z.coerce.date().optional(),
});

export const updateRecurringExpenseSchema = z.object({
  amount: z.coerce.number().positive("Amount must be greater than 0").optional(),
  note: z.string().max(200).optional(),
  categoryId: z.uuid("Invalid category").optional(),
  endDate: z.coerce.date().nullable().optional(),
  isActive: z.boolean().optional(),
});

export type CreateRecurringExpenseInput = z.infer<typeof createRecurringExpenseSchema>;
export type UpdateRecurringExpenseInput = z.infer<typeof updateRecurringExpenseSchema>;

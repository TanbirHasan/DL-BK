import { z } from "zod";

const frequencyEnum = z.enum(["DAILY", "WEEKLY", "MONTHLY", "YEARLY"]);

const weekendDaysSchema = z
  .array(z.number().int().min(0).max(6))
  .max(7)
  .refine((days) => new Set(days).size === days.length, "Weekend days must be unique");

export const createRecurringExpenseSchema = z.object({
  amount: z.coerce.number().positive("Amount must be greater than 0"),
  note: z.string().max(200).optional(),
  categoryId: z.uuid("Invalid category"),
  frequency: frequencyEnum,
  startDate: z.coerce.date(),
  endDate: z.coerce.date().optional(),
  skipWeekends: z.boolean().optional(),
  weekendDays: weekendDaysSchema.optional(),
});

export const updateRecurringExpenseSchema = z.object({
  amount: z.coerce.number().positive("Amount must be greater than 0").optional(),
  note: z.string().max(200).optional(),
  categoryId: z.uuid("Invalid category").optional(),
  endDate: z.coerce.date().nullable().optional(),
  isActive: z.boolean().optional(),
  skipWeekends: z.boolean().optional(),
  weekendDays: weekendDaysSchema.optional(),
});

export type CreateRecurringExpenseInput = z.infer<typeof createRecurringExpenseSchema>;
export type UpdateRecurringExpenseInput = z.infer<typeof updateRecurringExpenseSchema>;

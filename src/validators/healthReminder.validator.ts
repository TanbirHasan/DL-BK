import { z } from "zod";

export const createHealthReminderSchema = z.object({
  title: z.string().min(1, "Title is required").max(150),
  notes: z.string().max(500).optional(),
  type: z.enum(["MEDICINE", "DOCTOR", "WATER", "EXERCISE", "OTHER"]),
  frequency: z.enum(["ONCE", "DAILY", "WEEKLY", "MONTHLY"]).optional(),
  dueAt: z.coerce.date(),
  notifyBefore: z.coerce.number().int().min(0).optional(),
});

export const updateHealthReminderSchema = z.object({
  title: z.string().min(1).max(150).optional(),
  notes: z.string().max(500).optional(),
  type: z.enum(["MEDICINE", "DOCTOR", "WATER", "EXERCISE", "OTHER"]).optional(),
  frequency: z.enum(["ONCE", "DAILY", "WEEKLY", "MONTHLY"]).optional(),
  dueAt: z.coerce.date().optional(),
  notifyBefore: z.coerce.number().int().min(0).optional(),
  isCompleted: z.boolean().optional(),
});

export type CreateHealthReminderInput = z.infer<typeof createHealthReminderSchema>;
export type UpdateHealthReminderInput = z.infer<typeof updateHealthReminderSchema>;

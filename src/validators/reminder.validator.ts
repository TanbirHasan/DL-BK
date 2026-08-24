import { z } from "zod";

export const createReminderSchema = z.object({
  title: z.string().min(1, "Title is required").max(150),
  notes: z.string().max(500).optional(),
  type: z.enum(["TASK", "CALL"]).optional(),
  dueAt: z.coerce.date(),
  notifyBefore: z.coerce.number().int().min(0).optional(),
});

export const updateReminderSchema = z.object({
  title: z.string().min(1).max(150).optional(),
  notes: z.string().max(500).optional(),
  type: z.enum(["TASK", "CALL"]).optional(),
  dueAt: z.coerce.date().optional(),
  notifyBefore: z.coerce.number().int().min(0).optional(),
  isCompleted: z.boolean().optional(),
});

export type CreateReminderInput = z.infer<typeof createReminderSchema>;
export type UpdateReminderInput = z.infer<typeof updateReminderSchema>;

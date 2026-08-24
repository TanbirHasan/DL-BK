import { z } from "zod";

export const createItemSchema = z.object({
  name: z.string().min(1, "Name is required").max(100),
  categoryId: z.uuid("Select a category"),
  unit: z.string().max(20).optional(),
});

export const updateItemSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  categoryId: z.uuid("Select a category").optional(),
  unit: z.string().max(20).nullable().optional(),
});

export type CreateItemInput = z.infer<typeof createItemSchema>;
export type UpdateItemInput = z.infer<typeof updateItemSchema>;

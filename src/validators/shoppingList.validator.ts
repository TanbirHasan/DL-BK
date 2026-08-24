import { z } from "zod";

export const createShoppingListSchema = z.object({
  title: z.string().min(1, "Title is required").max(100),
  items: z.array(z.string().min(1)).optional(),
});

export const updateShoppingListSchema = z.object({
  title: z.string().min(1, "Title is required").max(100),
});

export const addItemSchema = z.object({
  name: z.string().min(1, "Item name is required").max(100),
});

export const updateItemSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  isChecked: z.boolean().optional(),
});

export type CreateShoppingListInput = z.infer<typeof createShoppingListSchema>;
export type UpdateShoppingListInput = z.infer<typeof updateShoppingListSchema>;
export type AddItemInput = z.infer<typeof addItemSchema>;
export type UpdateItemInput = z.infer<typeof updateItemSchema>;

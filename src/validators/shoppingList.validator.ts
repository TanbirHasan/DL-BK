import { z } from "zod";

export const createShoppingListSchema = z.object({
  title: z.string().min(1, "Title is required").max(100),
  itemIds: z.array(z.uuid()).optional(),
});

export const updateShoppingListSchema = z.object({
  title: z.string().min(1, "Title is required").max(100),
});

export const addItemSchema = z.object({
  itemId: z.uuid("Select an item"),
  quantity: z.coerce.number().positive("Quantity must be greater than 0").optional(),
  price: z.coerce.number().positive("Price must be greater than 0").optional(),
});

export const updateItemQuantitySchema = z.object({
  quantity: z.coerce.number().positive("Quantity must be greater than 0").nullable(),
});

export const updateItemPriceSchema = z.object({
  price: z.coerce.number().positive("Price must be greater than 0").nullable(),
});

export const checkItemSchema = z.object({
  price: z.coerce.number().positive("Enter the price you paid").optional(),
});

export const completeListSchema = z.object({
  items: z.array(
    z.object({
      itemId: z.uuid(),
      price: z.coerce.number().positive("Enter the price you paid").optional(),
    })
  ),
});

export type CreateShoppingListInput = z.infer<typeof createShoppingListSchema>;
export type UpdateShoppingListInput = z.infer<typeof updateShoppingListSchema>;
export type AddItemInput = z.infer<typeof addItemSchema>;
export type UpdateItemQuantityInput = z.infer<typeof updateItemQuantitySchema>;
export type UpdateItemPriceInput = z.infer<typeof updateItemPriceSchema>;
export type CheckItemInput = z.infer<typeof checkItemSchema>;
export type CompleteListInput = z.infer<typeof completeListSchema>;

import { z } from "zod";

export const createBillSchema = z
  .object({
    name: z.string().trim().min(1, "Name is required").max(100),
    amount: z.coerce.number().positive("Amount must be greater than 0").optional(),
    isVariable: z.boolean().default(false),
    dueDay: z.coerce.number().int().min(1, "Due day must be 1–31").max(31, "Due day must be 1–31"),
    notifyBefore: z.coerce.number().int().min(0).max(30).default(2),
    isActive: z.boolean().default(true),
    categoryId: z.string().uuid("A category is required"),
  })
  .refine((data) => data.isVariable || data.amount !== undefined, {
    message: "Amount is required unless the bill is variable",
    path: ["amount"],
  });

export const updateBillSchema = z.object({
  name: z.string().trim().min(1).max(100).optional(),
  amount: z.coerce.number().positive("Amount must be greater than 0").nullable().optional(),
  isVariable: z.boolean().optional(),
  dueDay: z.coerce.number().int().min(1).max(31).optional(),
  notifyBefore: z.coerce.number().int().min(0).max(30).optional(),
  isActive: z.boolean().optional(),
  categoryId: z.string().uuid().optional(),
});

export const markPaidSchema = z.object({
  amountPaid: z.coerce.number().positive("Amount paid must be greater than 0"),
  paidDate: z.coerce.date().optional(),
});

export type CreateBillInput = z.infer<typeof createBillSchema>;
export type UpdateBillInput = z.infer<typeof updateBillSchema>;
export type MarkPaidInput = z.infer<typeof markPaidSchema>;

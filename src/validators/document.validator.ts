import { z } from "zod";

export const createDocumentSchema = z.object({
  title: z.string().min(1, "Title is required").max(150),
  type: z.enum(["PASSPORT", "NID", "INSURANCE", "WARRANTY", "LICENSE", "CERTIFICATE", "OTHER"]),
  identifier: z.string().max(150).optional(),
  notes: z.string().max(1000).optional(),
  issuer: z.string().max(150).optional(),
  issuedAt: z.coerce.date().optional(),
  expiresAt: z.coerce.date().optional(),
  reminderDate: z.coerce.date().optional(),
  storageLocation: z.string().max(200).optional(),
});

export const updateDocumentSchema = z.object({
  title: z.string().min(1).max(150).optional(),
  type: z.enum(["PASSPORT", "NID", "INSURANCE", "WARRANTY", "LICENSE", "CERTIFICATE", "OTHER"]).optional(),
  identifier: z.string().max(150).nullable().optional(),
  notes: z.string().max(1000).nullable().optional(),
  issuer: z.string().max(150).nullable().optional(),
  issuedAt: z.coerce.date().nullable().optional(),
  expiresAt: z.coerce.date().nullable().optional(),
  reminderDate: z.coerce.date().nullable().optional(),
  storageLocation: z.string().max(200).nullable().optional(),
});

export type CreateDocumentInput = z.infer<typeof createDocumentSchema>;
export type UpdateDocumentInput = z.infer<typeof updateDocumentSchema>;

import { z } from "zod";

export const createJournalEntrySchema = z.object({
  title: z.string().min(1, "Title is required").max(150),
  content: z.string().min(1, "Content is required").max(5000),
  mood: z.enum(["GREAT", "GOOD", "OKAY", "LOW", "STRESSED"]).optional(),
  entryDate: z.coerce.date(),
});

export const updateJournalEntrySchema = z.object({
  title: z.string().min(1).max(150).optional(),
  content: z.string().min(1).max(5000).optional(),
  mood: z.enum(["GREAT", "GOOD", "OKAY", "LOW", "STRESSED"]).nullable().optional(),
  entryDate: z.coerce.date().optional(),
});

export type CreateJournalEntryInput = z.infer<typeof createJournalEntrySchema>;
export type UpdateJournalEntryInput = z.infer<typeof updateJournalEntrySchema>;

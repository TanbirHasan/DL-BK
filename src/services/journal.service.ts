import prisma from "../lib/prisma.js";
import { AppError } from "../utils/AppError.js";
import type { CreateJournalEntryInput, UpdateJournalEntryInput } from "../validators/journal.validator.js";

export interface JournalFilters {
  year?: number;
  month?: number;
}

function dateRange(filters: JournalFilters) {
  if (!filters.year || !filters.month) return {};
  const start = new Date(Date.UTC(filters.year, filters.month - 1, 1));
  const end = new Date(Date.UTC(filters.year, filters.month, 1));
  return { entryDate: { gte: start, lt: end } };
}

export const create = async (userId: string, input: CreateJournalEntryInput) => {
  return prisma.journalEntry.create({ data: { ...input, userId } });
};

export const getAll = async (userId: string, filters: JournalFilters) => {
  return prisma.journalEntry.findMany({
    where: { userId, ...dateRange(filters) },
    orderBy: { entryDate: "desc" },
  });
};

const findOwned = async (userId: string, id: string) => {
  const entry = await prisma.journalEntry.findUnique({ where: { id } });
  if (!entry || entry.userId !== userId) {
    throw new AppError("Journal entry not found", 404);
  }
  return entry;
};

export const update = async (userId: string, id: string, input: UpdateJournalEntryInput) => {
  await findOwned(userId, id);
  return prisma.journalEntry.update({ where: { id }, data: input });
};

export const remove = async (userId: string, id: string) => {
  await findOwned(userId, id);
  await prisma.journalEntry.delete({ where: { id } });
};

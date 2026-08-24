import prisma from "../lib/prisma.js";
import { AppError } from "../utils/AppError.js";
import type {
  CreateRecurringExpenseInput,
  UpdateRecurringExpenseInput,
} from "../validators/recurringExpense.validator.js";
import type { RecurrenceFrequency } from "../generated/prisma/enums.js";

const MAX_CATCHUP_RUNS = 12;

export const computeNextRunDate = (date: Date, frequency: RecurrenceFrequency): Date => {
  const next = new Date(date);
  switch (frequency) {
    case "DAILY":
      next.setDate(next.getDate() + 1);
      break;
    case "WEEKLY":
      next.setDate(next.getDate() + 7);
      break;
    case "MONTHLY":
      next.setMonth(next.getMonth() + 1);
      break;
    case "YEARLY":
      next.setFullYear(next.getFullYear() + 1);
      break;
  }
  return next;
};

const findOwnedCategory = async (userId: string, categoryId: string) => {
  const category = await prisma.category.findUnique({ where: { id: categoryId } });
  if (!category || category.userId !== userId) {
    throw new AppError("Category not found", 404);
  }
};

export const create = async (userId: string, input: CreateRecurringExpenseInput) => {
  await findOwnedCategory(userId, input.categoryId);

  if (input.endDate && input.endDate < input.startDate) {
    throw new AppError("End date must be after the start date", 400);
  }

  return prisma.recurringExpense.create({
    data: {
      amount: input.amount,
      note: input.note,
      categoryId: input.categoryId,
      frequency: input.frequency,
      startDate: input.startDate,
      nextRunDate: input.startDate,
      endDate: input.endDate,
      userId,
    },
    include: { category: true },
  });
};

export const getAll = async (userId: string) => {
  return prisma.recurringExpense.findMany({
    where: { userId },
    include: { category: true },
    orderBy: { nextRunDate: "asc" },
  });
};

const findOwned = async (userId: string, id: string) => {
  const recurringExpense = await prisma.recurringExpense.findUnique({ where: { id } });
  if (!recurringExpense || recurringExpense.userId !== userId) {
    throw new AppError("Recurring expense not found", 404);
  }
  return recurringExpense;
};

export const update = async (userId: string, id: string, input: UpdateRecurringExpenseInput) => {
  const existing = await findOwned(userId, id);
  if (input.categoryId) {
    await findOwnedCategory(userId, input.categoryId);
  }
  if (input.endDate && input.endDate < existing.startDate) {
    throw new AppError("End date must be after the start date", 400);
  }
  return prisma.recurringExpense.update({ where: { id }, data: input, include: { category: true } });
};

export const remove = async (userId: string, id: string) => {
  await findOwned(userId, id);
  await prisma.recurringExpense.delete({ where: { id } });
};

/**
 * Generates concrete Expense rows for every RecurringExpense template that is
 * due, across all users. Intended to be invoked by the scheduled job. Caps
 * catch-up per template so a template left un-run for a long time (e.g. server
 * downtime) doesn't flood the expense list — it backfills a bounded number of
 * occurrences, then jumps straight to the next one.
 */
export const generateDueExpenses = async (): Promise<number> => {
  const now = new Date();
  const dueTemplates = await prisma.recurringExpense.findMany({
    where: {
      isActive: true,
      nextRunDate: { lte: now },
      OR: [{ endDate: null }, { endDate: { gte: now } }],
    },
  });

  let generatedCount = 0;

  for (const template of dueTemplates) {
    let cursor = template.nextRunDate;
    let runs = 0;

    while (cursor <= now && runs < MAX_CATCHUP_RUNS) {
      if (template.endDate && cursor > template.endDate) break;

      await prisma.$transaction(async (tx) => {
        await tx.expense.create({
          data: {
            amount: template.amount,
            note: template.note,
            date: cursor,
            categoryId: template.categoryId,
            userId: template.userId,
            recurringExpenseId: template.id,
          },
        });
      });

      generatedCount += 1;
      runs += 1;
      cursor = computeNextRunDate(cursor, template.frequency);
    }

    // If catch-up capped out while still behind, skip ahead to the next
    // future occurrence instead of continuing to backfill indefinitely.
    while (cursor <= now) {
      cursor = computeNextRunDate(cursor, template.frequency);
    }

    await prisma.recurringExpense.update({
      where: { id: template.id },
      data: { nextRunDate: cursor },
    });
  }

  return generatedCount;
};

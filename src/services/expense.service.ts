import prisma from "../lib/prisma.js";
import { AppError } from "../utils/AppError.js";
import type { CreateExpenseInput, UpdateExpenseInput } from "../validators/expense.validator.js";

export interface ExpenseFilters {
  month?: number;
  year?: number;
  categoryId?: string;
  search?: string;
  minAmount?: number;
  maxAmount?: number;
}

const getMonthRange = (year: number, month: number) => {
  const start = new Date(Date.UTC(year, month - 1, 1));
  const end = new Date(Date.UTC(year, month, 1));
  return { gte: start, lt: end };
};

const findOwnedCategory = async (userId: string, categoryId: string) => {
  const category = await prisma.category.findUnique({ where: { id: categoryId } });
  if (!category || category.userId !== userId) {
    throw new AppError("Category not found", 404);
  }
};

export const create = async (userId: string, input: CreateExpenseInput) => {
  await findOwnedCategory(userId, input.categoryId);
  return prisma.expense.create({ data: { ...input, userId } });
};

export const getAll = async (userId: string, filters: ExpenseFilters) => {
  const where: Record<string, unknown> = { userId };

  if (filters.categoryId) {
    where.categoryId = filters.categoryId;
  }
  if (filters.month && filters.year) {
    where.date = getMonthRange(filters.year, filters.month);
  }
  if (filters.search) {
    where.note = { contains: filters.search, mode: "insensitive" };
  }
  if (filters.minAmount !== undefined || filters.maxAmount !== undefined) {
    const amount: Record<string, number> = {};
    if (filters.minAmount !== undefined) amount.gte = filters.minAmount;
    if (filters.maxAmount !== undefined) amount.lte = filters.maxAmount;
    where.amount = amount;
  }

  return prisma.expense.findMany({
    where,
    include: { category: true },
    orderBy: { date: "desc" },
  });
};

const findOwned = async (userId: string, id: string) => {
  const expense = await prisma.expense.findUnique({ where: { id } });
  if (!expense || expense.userId !== userId) {
    throw new AppError("Expense not found", 404);
  }
  return expense;
};

export const update = async (userId: string, id: string, input: UpdateExpenseInput) => {
  await findOwned(userId, id);
  if (input.categoryId) {
    await findOwnedCategory(userId, input.categoryId);
  }
  return prisma.expense.update({ where: { id }, data: input });
};

export const remove = async (userId: string, id: string) => {
  await findOwned(userId, id);

  const linkedListItem = await prisma.shoppingListItem.findUnique({ where: { expenseId: id } });

  await prisma.$transaction(async (tx) => {
    await tx.expense.delete({ where: { id } });
    if (linkedListItem) {
      // Price is intentionally kept (not cleared) so re-checking doesn't require re-entering it.
      await tx.shoppingListItem.update({
        where: { id: linkedListItem.id },
        data: { isChecked: false },
      });
    }
  });
};

export const getSummary = async (userId: string, year: number, month: number) => {
  const dateRange = getMonthRange(year, month);

  const expenses = await prisma.expense.findMany({
    where: { userId, date: dateRange },
    include: { category: true },
  });

  const total = expenses.reduce((sum, expense) => sum + Number(expense.amount), 0);

  const byCategory = new Map<string, { categoryId: string; categoryName: string; total: number }>();
  for (const expense of expenses) {
    const existing = byCategory.get(expense.categoryId);
    const amount = Number(expense.amount);
    if (existing) {
      existing.total += amount;
    } else {
      byCategory.set(expense.categoryId, {
        categoryId: expense.categoryId,
        categoryName: expense.category.name,
        total: amount,
      });
    }
  }

  return {
    year,
    month,
    total,
    byCategory: Array.from(byCategory.values()).sort((a, b) => b.total - a.total),
  };
};

import prisma from "../lib/prisma.js";
import { AppError } from "../utils/AppError.js";
import type { CreateIncomeInput, UpdateIncomeInput } from "../validators/income.validator.js";

export interface IncomeFilters {
  month?: number;
  year?: number;
}

const getMonthRange = (year: number, month: number) => {
  const start = new Date(Date.UTC(year, month - 1, 1));
  const end = new Date(Date.UTC(year, month, 1));
  return { gte: start, lt: end };
};

export const create = async (userId: string, input: CreateIncomeInput) => {
  return prisma.income.create({ data: { ...input, userId } });
};

export const getAll = async (userId: string, filters: IncomeFilters) => {
  const where: Record<string, unknown> = { userId };
  if (filters.month && filters.year) {
    where.date = getMonthRange(filters.year, filters.month);
  }

  return prisma.income.findMany({ where, orderBy: { date: "desc" } });
};

const findOwned = async (userId: string, id: string) => {
  const income = await prisma.income.findUnique({ where: { id } });
  if (!income || income.userId !== userId) {
    throw new AppError("Income not found", 404);
  }
  return income;
};

export const update = async (userId: string, id: string, input: UpdateIncomeInput) => {
  await findOwned(userId, id);
  return prisma.income.update({ where: { id }, data: input });
};

export const remove = async (userId: string, id: string) => {
  await findOwned(userId, id);
  await prisma.income.delete({ where: { id } });
};

export const getSummary = async (userId: string, year: number, month: number) => {
  const dateRange = getMonthRange(year, month);

  const incomes = await prisma.income.findMany({
    where: { userId, date: dateRange },
  });

  const total = incomes.reduce((sum, income) => sum + Number(income.amount), 0);

  const bySourceMap = new Map<string, { source: string; total: number; count: number }>();
  for (const income of incomes) {
    const amount = Number(income.amount);
    const existing = bySourceMap.get(income.source);
    if (existing) {
      existing.total += amount;
      existing.count += 1;
    } else {
      bySourceMap.set(income.source, { source: income.source, total: amount, count: 1 });
    }
  }

  return {
    year,
    month,
    total,
    count: incomes.length,
    bySource: Array.from(bySourceMap.values()).sort((a, b) => b.total - a.total),
  };
};

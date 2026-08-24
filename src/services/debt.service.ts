import prisma from "../lib/prisma.js";
import { AppError } from "../utils/AppError.js";
import type { CreateDebtInput, UpdateDebtInput } from "../validators/debt.validator.js";

export const create = async (userId: string, input: CreateDebtInput) => {
  return prisma.debt.create({ data: { ...input, userId } });
};

export interface DebtFilters {
  isSettled?: boolean;
  direction?: "LENT" | "BORROWED";
}

export const getAll = async (userId: string, filters: DebtFilters) => {
  return prisma.debt.findMany({
    where: {
      userId,
      ...(filters.isSettled !== undefined ? { isSettled: filters.isSettled } : {}),
      ...(filters.direction ? { direction: filters.direction } : {}),
    },
    orderBy: [{ isSettled: "asc" }, { date: "desc" }],
  });
};

const findOwned = async (userId: string, id: string) => {
  const debt = await prisma.debt.findUnique({ where: { id } });
  if (!debt || debt.userId !== userId) {
    throw new AppError("Debt not found", 404);
  }
  return debt;
};

export const update = async (userId: string, id: string, input: UpdateDebtInput) => {
  const existing = await findOwned(userId, id);

  const settledAtUpdate =
    input.isSettled === undefined || input.isSettled === existing.isSettled
      ? {}
      : { settledAt: input.isSettled ? new Date() : null };

  return prisma.debt.update({
    where: { id },
    data: { ...input, ...settledAtUpdate },
  });
};

export const remove = async (userId: string, id: string) => {
  await findOwned(userId, id);
  await prisma.debt.delete({ where: { id } });
};

export const getSummary = async (userId: string) => {
  const unsettled = await prisma.debt.findMany({ where: { userId, isSettled: false } });

  const totalOwedToMe = unsettled
    .filter((d) => d.direction === "LENT")
    .reduce((sum, d) => sum + Number(d.amount), 0);
  const totalIOwe = unsettled
    .filter((d) => d.direction === "BORROWED")
    .reduce((sum, d) => sum + Number(d.amount), 0);

  const byPersonMap = new Map<string, number>();
  for (const debt of unsettled) {
    const signedAmount = debt.direction === "LENT" ? Number(debt.amount) : -Number(debt.amount);
    byPersonMap.set(debt.personName, (byPersonMap.get(debt.personName) ?? 0) + signedAmount);
  }

  const byPerson = Array.from(byPersonMap.entries())
    .map(([personName, net]) => ({ personName, net }))
    .sort((a, b) => Math.abs(b.net) - Math.abs(a.net));

  return {
    totalOwedToMe,
    totalIOwe,
    net: totalOwedToMe - totalIOwe,
    byPerson,
  };
};

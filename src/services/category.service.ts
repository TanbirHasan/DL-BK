import prisma from "../lib/prisma.js";
import { AppError } from "../utils/AppError.js";
import type { CreateCategoryInput, UpdateCategoryInput } from "../validators/category.validator.js";

export const create = async (userId: string, input: CreateCategoryInput) => {
  const existing = await prisma.category.findUnique({
    where: { userId_name: { userId, name: input.name } },
  });
  if (existing) {
    throw new AppError("A category with this name already exists", 409);
  }

  return prisma.category.create({ data: { ...input, userId } });
};

export const getAll = async (userId: string) => {
  return prisma.category.findMany({ where: { userId }, orderBy: { name: "asc" } });
};

const findOwned = async (userId: string, id: string) => {
  const category = await prisma.category.findUnique({ where: { id } });
  if (!category || category.userId !== userId) {
    throw new AppError("Category not found", 404);
  }
  return category;
};

export const update = async (userId: string, id: string, input: UpdateCategoryInput) => {
  await findOwned(userId, id);
  return prisma.category.update({ where: { id }, data: input });
};

export const remove = async (userId: string, id: string) => {
  await findOwned(userId, id);

  const [expenseCount, itemCount, recurringExpenseCount] = await Promise.all([
    prisma.expense.count({ where: { categoryId: id } }),
    prisma.item.count({ where: { categoryId: id } }),
    prisma.recurringExpense.count({ where: { categoryId: id } }),
  ]);
  if (expenseCount > 0 || itemCount > 0 || recurringExpenseCount > 0) {
    throw new AppError(
      "Cannot delete a category that has expenses, items, or recurring expenses linked to it",
      409
    );
  }

  await prisma.category.delete({ where: { id } });
};

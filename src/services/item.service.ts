import prisma from "../lib/prisma.js";
import { AppError } from "../utils/AppError.js";
import type { CreateItemInput, UpdateItemInput } from "../validators/item.validator.js";

const findOwnedCategory = async (userId: string, categoryId: string) => {
  const category = await prisma.category.findUnique({ where: { id: categoryId } });
  if (!category || category.userId !== userId) {
    throw new AppError("Category not found", 404);
  }
};

export const create = async (userId: string, input: CreateItemInput) => {
  await findOwnedCategory(userId, input.categoryId);

  const existing = await prisma.item.findUnique({
    where: { userId_name: { userId, name: input.name } },
  });
  if (existing) {
    throw new AppError("An item with this name already exists", 409);
  }

  return prisma.item.create({ data: { ...input, userId }, include: { category: true } });
};

export const getAll = async (userId: string, categoryId?: string) => {
  return prisma.item.findMany({
    where: { userId, ...(categoryId ? { categoryId } : {}) },
    include: { category: true },
    orderBy: { name: "asc" },
  });
};

const findOwned = async (userId: string, id: string) => {
  const item = await prisma.item.findUnique({ where: { id } });
  if (!item || item.userId !== userId) {
    throw new AppError("Item not found", 404);
  }
  return item;
};

export const update = async (userId: string, id: string, input: UpdateItemInput) => {
  await findOwned(userId, id);
  if (input.categoryId) {
    await findOwnedCategory(userId, input.categoryId);
  }
  return prisma.item.update({ where: { id }, data: input, include: { category: true } });
};

export const remove = async (userId: string, id: string) => {
  await findOwned(userId, id);

  const usageCount = await prisma.shoppingListItem.count({ where: { itemId: id } });
  if (usageCount > 0) {
    throw new AppError("Cannot delete an item that is used in a shopping list", 409);
  }

  await prisma.item.delete({ where: { id } });
};

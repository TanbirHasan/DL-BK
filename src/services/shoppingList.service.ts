import prisma from "../lib/prisma.js";
import { AppError } from "../utils/AppError.js";
import type {
  CreateShoppingListInput,
  UpdateShoppingListInput,
  AddItemInput,
  UpdateItemInput,
} from "../validators/shoppingList.validator.js";

export const create = async (userId: string, input: CreateShoppingListInput) => {
  return prisma.shoppingList.create({
    data: {
      title: input.title,
      userId,
      items: input.items ? { create: input.items.map((name) => ({ name })) } : undefined,
    },
    include: { items: true },
  });
};

export const getAll = async (userId: string) => {
  return prisma.shoppingList.findMany({
    where: { userId },
    include: { items: true },
    orderBy: { createdAt: "desc" },
  });
};

const findOwnedList = async (userId: string, id: string) => {
  const list = await prisma.shoppingList.findUnique({ where: { id } });
  if (!list || list.userId !== userId) {
    throw new AppError("Shopping list not found", 404);
  }
  return list;
};

export const update = async (userId: string, id: string, input: UpdateShoppingListInput) => {
  await findOwnedList(userId, id);
  return prisma.shoppingList.update({ where: { id }, data: input, include: { items: true } });
};

export const remove = async (userId: string, id: string) => {
  await findOwnedList(userId, id);
  await prisma.shoppingList.delete({ where: { id } });
};

export const addItem = async (userId: string, listId: string, input: AddItemInput) => {
  await findOwnedList(userId, listId);
  return prisma.shoppingListItem.create({ data: { ...input, shoppingListId: listId } });
};

const findOwnedItem = async (userId: string, itemId: string) => {
  const item = await prisma.shoppingListItem.findUnique({
    where: { id: itemId },
    include: { shoppingList: true },
  });
  if (!item || item.shoppingList.userId !== userId) {
    throw new AppError("Item not found", 404);
  }
  return item;
};

export const updateItem = async (userId: string, itemId: string, input: UpdateItemInput) => {
  await findOwnedItem(userId, itemId);
  return prisma.shoppingListItem.update({ where: { id: itemId }, data: input });
};

export const removeItem = async (userId: string, itemId: string) => {
  await findOwnedItem(userId, itemId);
  await prisma.shoppingListItem.delete({ where: { id: itemId } });
};

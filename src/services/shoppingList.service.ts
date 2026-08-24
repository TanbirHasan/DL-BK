import prisma from "../lib/prisma.js";
import { AppError } from "../utils/AppError.js";
import type {
  CreateShoppingListInput,
  UpdateShoppingListInput,
  CheckItemInput,
  CompleteListInput,
  UpdateItemQuantityInput,
} from "../validators/shoppingList.validator.js";

const findOwnedItem = async (userId: string, itemId: string) => {
  const item = await prisma.item.findUnique({ where: { id: itemId } });
  if (!item || item.userId !== userId) {
    throw new AppError("Item not found", 404);
  }
  return item;
};

export const create = async (userId: string, input: CreateShoppingListInput) => {
  let itemsToCreate: { name: string; categoryId: string; itemId: string; unit: string | null }[] = [];

  if (input.itemIds && input.itemIds.length > 0) {
    const catalogItems = await prisma.item.findMany({
      where: { id: { in: input.itemIds }, userId },
    });
    if (catalogItems.length !== input.itemIds.length) {
      throw new AppError("One or more items were not found", 404);
    }
    itemsToCreate = catalogItems.map((item) => ({
      name: item.name,
      categoryId: item.categoryId,
      itemId: item.id,
      unit: item.unit,
    }));
  }

  return prisma.shoppingList.create({
    data: {
      title: input.title,
      userId,
      items: itemsToCreate.length > 0 ? { create: itemsToCreate } : undefined,
    },
    include: { items: { include: { category: true } } },
  });
};

export const getAll = async (userId: string) => {
  return prisma.shoppingList.findMany({
    where: { userId },
    include: { items: { include: { category: true } } },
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
  return prisma.shoppingList.update({
    where: { id },
    data: input,
    include: { items: { include: { category: true } } },
  });
};

export const remove = async (userId: string, id: string) => {
  await findOwnedList(userId, id);
  await prisma.shoppingList.delete({ where: { id } });
};

export const addItem = async (
  userId: string,
  listId: string,
  itemId: string,
  quantity?: number
) => {
  await findOwnedList(userId, listId);
  const item = await findOwnedItem(userId, itemId);

  return prisma.shoppingListItem.create({
    data: {
      name: item.name,
      categoryId: item.categoryId,
      itemId: item.id,
      unit: item.unit,
      quantity,
      shoppingListId: listId,
    },
    include: { category: true },
  });
};

const findOwnedListItem = async (userId: string, itemId: string) => {
  const item = await prisma.shoppingListItem.findUnique({
    where: { id: itemId },
    include: { shoppingList: true },
  });
  if (!item || item.shoppingList.userId !== userId) {
    throw new AppError("Item not found", 404);
  }
  return item;
};

export const removeItem = async (userId: string, itemId: string) => {
  await findOwnedListItem(userId, itemId);
  await prisma.shoppingListItem.delete({ where: { id: itemId } });
};

export const updateItemQuantity = async (
  userId: string,
  itemId: string,
  input: UpdateItemQuantityInput
) => {
  await findOwnedListItem(userId, itemId);
  return prisma.shoppingListItem.update({
    where: { id: itemId },
    data: { quantity: input.quantity },
    include: { category: true },
  });
};

export const checkItem = async (userId: string, itemId: string, input: CheckItemInput) => {
  const listItem = await findOwnedListItem(userId, itemId);
  if (listItem.isChecked) {
    throw new AppError("Item is already checked off", 400);
  }

  return prisma.$transaction(async (tx) => {
    const expense = await tx.expense.create({
      data: {
        amount: input.price,
        date: new Date(),
        categoryId: listItem.categoryId,
        userId,
        note: `${listItem.shoppingList.title}: ${listItem.name}`,
      },
    });

    return tx.shoppingListItem.update({
      where: { id: itemId },
      data: { isChecked: true, price: input.price, expenseId: expense.id },
      include: { category: true },
    });
  });
};

export const uncheckItem = async (userId: string, itemId: string) => {
  const listItem = await findOwnedListItem(userId, itemId);
  if (!listItem.isChecked) {
    throw new AppError("Item is not checked off", 400);
  }

  return prisma.$transaction(async (tx) => {
    if (listItem.expenseId) {
      await tx.expense.delete({ where: { id: listItem.expenseId } });
    }

    return tx.shoppingListItem.update({
      where: { id: itemId },
      data: { isChecked: false, price: null, expenseId: null },
      include: { category: true },
    });
  });
};

export const completeList = async (userId: string, listId: string, input: CompleteListInput) => {
  await findOwnedList(userId, listId);

  const results = [];
  for (const entry of input.items) {
    const listItem = await prisma.shoppingListItem.findUnique({ where: { id: entry.itemId } });
    if (!listItem || listItem.shoppingListId !== listId) {
      throw new AppError("One or more items do not belong to this list", 404);
    }
    if (!listItem.isChecked) {
      results.push(await checkItem(userId, entry.itemId, { price: entry.price }));
    }
  }
  return results;
};

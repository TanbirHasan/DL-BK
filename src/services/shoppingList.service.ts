import prisma from "../lib/prisma.js";
import { AppError } from "../utils/AppError.js";
import type {
  CreateShoppingListInput,
  UpdateShoppingListInput,
  CheckItemInput,
  CompleteListInput,
  UpdateItemQuantityInput,
  UpdateItemPriceInput,
} from "../validators/shoppingList.validator.js";

const findOwnedItem = async (userId: string, itemId: string) => {
  const item = await prisma.item.findUnique({ where: { id: itemId } });
  if (!item || item.userId !== userId) {
    throw new AppError("Item not found", 404);
  }
  return item;
};

const round2 = (value: number) => Math.round(value * 100) / 100;

/**
 * Line price from a catalog unit price and a quantity, or undefined when either
 * is missing. Used to auto-fill a shopping-list item's price.
 */
const derivePrice = (
  unitPrice: { toString(): string } | null,
  quantity: number | null | undefined
): number | undefined => {
  if (unitPrice == null || quantity == null) return undefined;
  return round2(Number(unitPrice) * quantity);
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
  quantity?: number,
  price?: number
) => {
  await findOwnedList(userId, listId);
  const item = await findOwnedItem(userId, itemId);

  // An explicit price always wins; otherwise derive it from quantity * unit price.
  const resolvedPrice = price ?? derivePrice(item.price, quantity);

  return prisma.shoppingListItem.create({
    data: {
      name: item.name,
      categoryId: item.categoryId,
      itemId: item.id,
      unit: item.unit,
      quantity,
      price: resolvedPrice,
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
  const listItem = await findOwnedListItem(userId, itemId);

  // Auto-fill price from the catalog unit price only when none is set yet — a
  // manually entered price is never overwritten by a quantity change.
  let price: number | undefined;
  if (listItem.price == null && input.quantity != null) {
    const catalogItem = await prisma.item.findUnique({ where: { id: listItem.itemId } });
    price = derivePrice(catalogItem?.price ?? null, input.quantity);
  }

  return prisma.shoppingListItem.update({
    where: { id: itemId },
    data: { quantity: input.quantity, ...(price !== undefined ? { price } : {}) },
    include: { category: true },
  });
};

export const updateItemPrice = async (
  userId: string,
  itemId: string,
  input: UpdateItemPriceInput
) => {
  const listItem = await findOwnedListItem(userId, itemId);

  return prisma.$transaction(async (tx) => {
    if (listItem.expenseId) {
      if (input.price === null) {
        throw new AppError("Uncheck the item before clearing its price", 400);
      }
      // Keep the already-created expense in sync with the edited price.
      await tx.expense.update({ where: { id: listItem.expenseId }, data: { amount: input.price } });
    }

    return tx.shoppingListItem.update({
      where: { id: itemId },
      data: { price: input.price },
      include: { category: true },
    });
  });
};

export const checkItem = async (userId: string, itemId: string, input: CheckItemInput) => {
  const listItem = await findOwnedListItem(userId, itemId);
  if (listItem.isChecked) {
    throw new AppError("Item is already checked off", 400);
  }

  let price = input.price ?? (listItem.price ? Number(listItem.price) : undefined);
  if (price === undefined) {
    // Last resort: derive from the catalog unit price and this item's quantity.
    const catalogItem = await prisma.item.findUnique({ where: { id: listItem.itemId } });
    price = derivePrice(
      catalogItem?.price ?? null,
      listItem.quantity ? Number(listItem.quantity) : undefined
    );
  }
  if (price === undefined) {
    throw new AppError("Set a price before checking this item off", 400);
  }

  return prisma.$transaction(async (tx) => {
    const expense = await tx.expense.create({
      data: {
        amount: price,
        date: new Date(),
        categoryId: listItem.categoryId,
        userId,
        note: `${listItem.shoppingList.title}: ${listItem.name}`,
      },
    });

    return tx.shoppingListItem.update({
      where: { id: itemId },
      data: { isChecked: true, price, expenseId: expense.id },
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

    // Price is intentionally kept (not cleared) so re-checking doesn't require re-entering it.
    return tx.shoppingListItem.update({
      where: { id: itemId },
      data: { isChecked: false, expenseId: null },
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

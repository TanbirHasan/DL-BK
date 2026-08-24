import prisma from "../lib/prisma.js";
import { AppError } from "../utils/AppError.js";
import type { CreateReminderInput, UpdateReminderInput } from "../validators/reminder.validator.js";

export const create = async (userId: string, input: CreateReminderInput) => {
  return prisma.reminder.create({ data: { ...input, userId } });
};

export const getAll = async (userId: string, includeCompleted: boolean) => {
  return prisma.reminder.findMany({
    where: { userId, ...(includeCompleted ? {} : { isCompleted: false }) },
    orderBy: { dueAt: "asc" },
  });
};

const findOwned = async (userId: string, id: string) => {
  const reminder = await prisma.reminder.findUnique({ where: { id } });
  if (!reminder || reminder.userId !== userId) {
    throw new AppError("Reminder not found", 404);
  }
  return reminder;
};

export const update = async (userId: string, id: string, input: UpdateReminderInput) => {
  await findOwned(userId, id);
  return prisma.reminder.update({ where: { id }, data: input });
};

export const remove = async (userId: string, id: string) => {
  await findOwned(userId, id);
  await prisma.reminder.delete({ where: { id } });
};

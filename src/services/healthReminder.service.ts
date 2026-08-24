import prisma from "../lib/prisma.js";
import { AppError } from "../utils/AppError.js";
import type {
  CreateHealthReminderInput,
  UpdateHealthReminderInput,
} from "../validators/healthReminder.validator.js";

export const create = async (userId: string, input: CreateHealthReminderInput) => {
  return prisma.healthReminder.create({ data: { ...input, userId } });
};

export const getAll = async (userId: string, includeCompleted: boolean) => {
  return prisma.healthReminder.findMany({
    where: { userId, ...(includeCompleted ? {} : { isCompleted: false }) },
    orderBy: [{ isCompleted: "asc" }, { dueAt: "asc" }],
  });
};

const findOwned = async (userId: string, id: string) => {
  const reminder = await prisma.healthReminder.findUnique({ where: { id } });
  if (!reminder || reminder.userId !== userId) {
    throw new AppError("Health reminder not found", 404);
  }
  return reminder;
};

export const update = async (userId: string, id: string, input: UpdateHealthReminderInput) => {
  await findOwned(userId, id);
  return prisma.healthReminder.update({ where: { id }, data: input });
};

export const remove = async (userId: string, id: string) => {
  await findOwned(userId, id);
  await prisma.healthReminder.delete({ where: { id } });
};

import prisma from "../lib/prisma.js";
import { AppError } from "../utils/AppError.js";
import * as pushService from "./push.service.js";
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
  const existing = await findOwned(userId, id);

  // Rescheduling a reminder (new due time or notify-before window) means the
  // notify threshold hasn't fired for the new time yet, so let it notify again.
  const dueAtChanged = input.dueAt && input.dueAt.getTime() !== existing.dueAt.getTime();
  const notifyBeforeChanged =
    input.notifyBefore !== undefined && input.notifyBefore !== existing.notifyBefore;

  return prisma.reminder.update({
    where: { id },
    data: {
      ...input,
      ...(dueAtChanged || notifyBeforeChanged ? { notifiedAt: null } : {}),
    },
  });
};

export const remove = async (userId: string, id: string) => {
  await findOwned(userId, id);
  await prisma.reminder.delete({ where: { id } });
};

/**
 * Finds reminders that have crossed their "notify before due" threshold and
 * haven't been notified yet, sends a push notification for each, and marks
 * them as notified. Intended to be invoked by the scheduled job.
 */
export const notifyDueReminders = async (): Promise<number> => {
  const now = new Date();

  const candidates = await prisma.reminder.findMany({
    where: { isCompleted: false, notifiedAt: null },
  });

  const due = candidates.filter(
    (reminder) => new Date(reminder.dueAt.getTime() - reminder.notifyBefore * 60_000) <= now
  );

  await Promise.all(
    due.map(async (reminder) => {
      await pushService.sendToUser(reminder.userId, {
        title: reminder.type === "CALL" ? `Call: ${reminder.title}` : reminder.title,
        body: `Due ${reminder.dueAt.toLocaleString()}`,
      });
      await prisma.reminder.update({ where: { id: reminder.id }, data: { notifiedAt: now } });
    })
  );

  return due.length;
};

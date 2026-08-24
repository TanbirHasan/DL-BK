import prisma from "../lib/prisma.js";
import { AppError } from "../utils/AppError.js";
import type { CreateDocumentInput, UpdateDocumentInput } from "../validators/document.validator.js";

export interface DocumentFilters {
  expiringOnly?: boolean;
}

export const create = async (userId: string, input: CreateDocumentInput) => {
  return prisma.documentRecord.create({ data: { ...input, userId } });
};

export const getAll = async (userId: string, filters: DocumentFilters) => {
  const today = new Date();
  const soon = new Date(today);
  soon.setDate(soon.getDate() + 60);

  return prisma.documentRecord.findMany({
    where: {
      userId,
      ...(filters.expiringOnly ? { expiresAt: { gte: today, lte: soon } } : {}),
    },
    orderBy: [{ expiresAt: "asc" }, { createdAt: "desc" }],
  });
};

const findOwned = async (userId: string, id: string) => {
  const document = await prisma.documentRecord.findUnique({ where: { id } });
  if (!document || document.userId !== userId) {
    throw new AppError("Document not found", 404);
  }
  return document;
};

export const update = async (userId: string, id: string, input: UpdateDocumentInput) => {
  await findOwned(userId, id);
  return prisma.documentRecord.update({ where: { id }, data: input });
};

export const remove = async (userId: string, id: string) => {
  await findOwned(userId, id);
  await prisma.documentRecord.delete({ where: { id } });
};

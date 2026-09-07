import prisma from "../lib/prisma.js";
import { AppError } from "../utils/AppError.js";
import type {
  CreateJobApplicationInput,
  UpdateJobApplicationInput,
} from "../validators/jobApplication.validator.js";
import type { JobApplicationStatus } from "../generated/prisma/enums.js";

export const create = async (userId: string, input: CreateJobApplicationInput) => {
  return prisma.jobApplication.create({
    data: {
      ...input,
      status: input.status ?? "APPLIED",
      appliedDate: input.appliedDate ?? new Date(),
      userId,
    },
  });
};

export const getAll = async (userId: string, status?: JobApplicationStatus) => {
  return prisma.jobApplication.findMany({
    where: { userId, ...(status ? { status } : {}) },
    orderBy: { appliedDate: "desc" },
  });
};

const findOwned = async (userId: string, id: string) => {
  const jobApplication = await prisma.jobApplication.findUnique({ where: { id } });
  if (!jobApplication || jobApplication.userId !== userId) {
    throw new AppError("Job application not found", 404);
  }
  return jobApplication;
};

export const update = async (userId: string, id: string, input: UpdateJobApplicationInput) => {
  await findOwned(userId, id);
  return prisma.jobApplication.update({ where: { id }, data: input });
};

export const remove = async (userId: string, id: string) => {
  await findOwned(userId, id);
  await prisma.jobApplication.delete({ where: { id } });
};

export const getSummary = async (userId: string) => {
  const applications = await prisma.jobApplication.findMany({
    where: { userId },
    select: { status: true },
  });

  const byStatus: Record<JobApplicationStatus, number> = {
    NOT_APPLIED: 0,
    APPLIED: 0,
    ASSESSMENT: 0,
    INTERVIEW: 0,
    OFFER: 0,
    REJECTED: 0,
  };
  for (const app of applications) byStatus[app.status] += 1;

  return { total: applications.length, byStatus };
};

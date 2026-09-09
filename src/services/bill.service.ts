import prisma from "../lib/prisma.js";
import { AppError } from "../utils/AppError.js";
import * as pushService from "./push.service.js";
import type { CreateBillInput, UpdateBillInput, MarkPaidInput } from "../validators/bill.validator.js";
import type { BillPaymentStatus } from "../generated/prisma/enums.js";

/** UTC midnight of the given calendar day. */
const utcDay = (year: number, month: number, day: number) => new Date(Date.UTC(year, month - 1, day));

/** Today at UTC midnight — the cut-off used to decide whether a due date is past. */
const startOfTodayUtc = (now = new Date()) =>
  new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));

/**
 * The concrete due date for a bill in a given month, clamping the day of month
 * to the last day for short months (dueDay 31 in February → the 28th/29th).
 */
const computeDueDate = (year: number, month: number, dueDay: number) => {
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return utcDay(year, month, Math.min(dueDay, lastDay));
};

const statusForDueDate = (dueDate: Date, now = new Date()): BillPaymentStatus =>
  dueDate < startOfTodayUtc(now) ? "OVERDUE" : "UPCOMING";

const findOwnedCategory = async (userId: string, categoryId: string) => {
  const category = await prisma.category.findUnique({ where: { id: categoryId } });
  if (!category || category.userId !== userId) {
    throw new AppError("Category not found", 404);
  }
};

const findOwnedBill = async (userId: string, id: string) => {
  const bill = await prisma.bill.findUnique({ where: { id } });
  if (!bill || bill.userId !== userId) {
    throw new AppError("Bill not found", 404);
  }
  return bill;
};

const findOwnedPayment = async (userId: string, id: string) => {
  const payment = await prisma.billPayment.findUnique({ where: { id }, include: { bill: true } });
  if (!payment || payment.userId !== userId) {
    throw new AppError("Bill payment not found", 404);
  }
  return payment;
};

export const create = async (userId: string, input: CreateBillInput) => {
  await findOwnedCategory(userId, input.categoryId);

  const bill = await prisma.bill.create({
    data: {
      name: input.name,
      amount: input.isVariable ? null : input.amount,
      isVariable: input.isVariable,
      dueDay: input.dueDay,
      notifyBefore: input.notifyBefore,
      isActive: input.isActive,
      categoryId: input.categoryId,
      userId,
    },
    include: { category: true },
  });

  // Give the current month a payment row straight away so the bill shows up on
  // this month's list without waiting for the nightly job.
  if (bill.isActive) {
    await ensurePaymentsForCurrentMonth(userId);
  }

  return bill;
};

export const getAll = async (userId: string) => {
  return prisma.bill.findMany({
    where: { userId },
    include: { category: true },
    orderBy: [{ isActive: "desc" }, { dueDay: "asc" }],
  });
};

export const update = async (userId: string, id: string, input: UpdateBillInput) => {
  const existing = await findOwnedBill(userId, id);
  if (input.categoryId) {
    await findOwnedCategory(userId, input.categoryId);
  }

  const isVariable = input.isVariable ?? existing.isVariable;
  // Keep amount/isVariable consistent: a variable bill never carries an amount.
  let amount = input.amount === undefined ? existing.amount : input.amount;
  if (isVariable) amount = null;
  if (!isVariable && amount === null) {
    throw new AppError("Amount is required unless the bill is variable", 400);
  }

  const bill = await prisma.bill.update({
    where: { id },
    data: {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.dueDay !== undefined ? { dueDay: input.dueDay } : {}),
      ...(input.notifyBefore !== undefined ? { notifyBefore: input.notifyBefore } : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      ...(input.categoryId !== undefined ? { categoryId: input.categoryId } : {}),
      isVariable,
      amount,
    },
    include: { category: true },
  });

  // If the due day moved, re-point this month's unpaid payment at the new date.
  if (input.dueDay !== undefined && input.dueDay !== existing.dueDay) {
    const now = new Date();
    const dueDate = computeDueDate(now.getUTCFullYear(), now.getUTCMonth() + 1, bill.dueDay);
    await prisma.billPayment.updateMany({
      where: { billId: bill.id, status: { not: "PAID" }, year: now.getUTCFullYear(), month: now.getUTCMonth() + 1 },
      data: { dueDate, status: statusForDueDate(dueDate, now) },
    });
  }

  return bill;
};

export const remove = async (userId: string, id: string) => {
  await findOwnedBill(userId, id);
  // BillPayment rows cascade; any linked expenses are kept (expenseId set null).
  await prisma.bill.delete({ where: { id } });
};

/**
 * Ensures every active bill for this user has a BillPayment row for the current
 * calendar month, and refreshes UPCOMING → OVERDUE for past due dates. Safe to
 * call repeatedly (idempotent via the (billId, month, year) unique constraint).
 */
export const ensurePaymentsForCurrentMonth = async (userId: string) => {
  const now = new Date();
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth() + 1;

  const bills = await prisma.bill.findMany({ where: { userId, isActive: true } });

  for (const bill of bills) {
    const dueDate = computeDueDate(year, month, bill.dueDay);
    await prisma.billPayment.upsert({
      where: { billId_month_year: { billId: bill.id, month, year } },
      create: { billId: bill.id, userId, month, year, dueDate, status: statusForDueDate(dueDate, now) },
      update: {},
    });
  }

  // Roll any now-past unpaid payments to OVERDUE (across all months, not just this one).
  await prisma.billPayment.updateMany({
    where: { userId, status: "UPCOMING", dueDate: { lt: startOfTodayUtc(now) } },
    data: { status: "OVERDUE" },
  });
};

export const getPayments = async (userId: string, year: number, month: number) => {
  await ensurePaymentsForCurrentMonth(userId);

  return prisma.billPayment.findMany({
    where: { userId, year, month },
    include: { bill: { include: { category: true } } },
    orderBy: { dueDate: "asc" },
  });
};

export const markPaid = async (userId: string, paymentId: string, input: MarkPaidInput) => {
  const payment = await findOwnedPayment(userId, paymentId);
  if (payment.status === "PAID") {
    throw new AppError("This bill is already marked paid", 400);
  }

  const paidAt = input.paidDate ?? new Date();

  return prisma.$transaction(async (tx) => {
    const expense = await tx.expense.create({
      data: {
        amount: input.amountPaid,
        date: paidAt,
        categoryId: payment.bill.categoryId,
        userId,
        note: `Bill: ${payment.bill.name}`,
      },
    });

    return tx.billPayment.update({
      where: { id: paymentId },
      data: { status: "PAID", amountPaid: input.amountPaid, paidAt, expenseId: expense.id },
      include: { bill: { include: { category: true } } },
    });
  });
};

export const markUnpaid = async (userId: string, paymentId: string) => {
  const payment = await findOwnedPayment(userId, paymentId);
  if (payment.status !== "PAID") {
    throw new AppError("This bill is not marked paid", 400);
  }

  return prisma.$transaction(async (tx) => {
    if (payment.expenseId) {
      await tx.expense.delete({ where: { id: payment.expenseId } });
    }

    return tx.billPayment.update({
      where: { id: paymentId },
      data: {
        status: statusForDueDate(payment.dueDate),
        amountPaid: null,
        paidAt: null,
        expenseId: null,
      },
      include: { bill: { include: { category: true } } },
    });
  });
};

export const getSummary = async (userId: string, year: number, month: number) => {
  const payments = await getPayments(userId, year, month);

  let billed = 0;
  let paid = 0;
  let outstanding = 0;
  const byStatus: Record<BillPaymentStatus, number> = { UPCOMING: 0, PAID: 0, OVERDUE: 0 };

  for (const p of payments) {
    byStatus[p.status] += 1;
    const expected = Number(p.amountPaid ?? p.bill.amount ?? 0);
    billed += expected;
    if (p.status === "PAID") {
      paid += Number(p.amountPaid ?? 0);
    } else {
      outstanding += Number(p.bill.amount ?? 0);
    }
  }

  return {
    year,
    month,
    billed,
    paid,
    outstanding,
    count: payments.length,
    byStatus,
  };
};

/**
 * All-user variant of {@link ensurePaymentsForCurrentMonth} plus reminder
 * pushes. Intended for the nightly scheduled job.
 */
export const runBillsJob = async (): Promise<{ generated: number; notified: number }> => {
  const now = new Date();
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth() + 1;

  const bills = await prisma.bill.findMany({ where: { isActive: true } });
  const existing = await prisma.billPayment.findMany({
    where: { year, month, billId: { in: bills.map((b) => b.id) } },
    select: { billId: true },
  });
  const haveRow = new Set(existing.map((p) => p.billId));

  const toCreate = bills
    .filter((bill) => !haveRow.has(bill.id))
    .map((bill) => {
      const dueDate = computeDueDate(year, month, bill.dueDay);
      return {
        billId: bill.id,
        userId: bill.userId,
        month,
        year,
        dueDate,
        status: statusForDueDate(dueDate, now),
      };
    });

  if (toCreate.length > 0) {
    await prisma.billPayment.createMany({ data: toCreate });
  }
  const generated = toCreate.length;

  await prisma.billPayment.updateMany({
    where: { status: "UPCOMING", dueDate: { lt: startOfTodayUtc(now) } },
    data: { status: "OVERDUE" },
  });

  // Push a reminder for anything unpaid whose "notify before" window has opened.
  const candidates = await prisma.billPayment.findMany({
    where: { status: { in: ["UPCOMING", "OVERDUE"] }, notifiedAt: null },
    include: { bill: true },
  });

  const due = candidates.filter(
    (p) => new Date(p.dueDate.getTime() - p.bill.notifyBefore * 86_400_000) <= now
  );

  await Promise.all(
    due.map(async (p) => {
      const when = p.dueDate.toLocaleDateString();
      const amount = p.bill.amount ? ` (৳${Number(p.bill.amount)})` : "";
      await pushService.sendToUser(p.userId, {
        title: `Bill due: ${p.bill.name}${amount}`,
        body: p.status === "OVERDUE" ? `Was due ${when} — still unpaid` : `Due ${when}`,
        url: "/dashboard/bills",
      });
      await prisma.billPayment.update({ where: { id: p.id }, data: { notifiedAt: now } });
    })
  );

  return { generated, notified: due.length };
};

import prisma from "../lib/prisma.js";

export type AgendaKind =
  | "reminder"
  | "bill"
  | "recurring-expense"
  | "job-deadline"
  | "document"
  | "health";

export interface AgendaItem {
  id: string;
  kind: AgendaKind;
  title: string;
  subtitle: string | null;
  date: string;
  amount: number | null;
  status: string | null;
  href: string;
  overdue: boolean;
}

const startOfTodayUtc = (now = new Date()) =>
  new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));

/**
 * Collects every dated, still-actionable item across the app — reminders, unpaid
 * bills, upcoming recurring expenses, job-application deadlines, document expiry,
 * and health reminders — into one date-sorted list for the "Upcoming" view.
 *
 * Anything still pending is included regardless of how far in the past its date
 * is (an overdue bill or a missed renewal is the most urgent thing to show);
 * future items are capped at `days` ahead.
 */
export const getAgenda = async (userId: string, days: number): Promise<AgendaItem[]> => {
  const now = new Date();
  const today = startOfTodayUtc(now);
  const horizon = new Date(now.getTime() + days * 86_400_000);

  const [reminders, billPayments, recurring, jobApps, documents, healthReminders] = await Promise.all(
    [
      prisma.reminder.findMany({
        where: { userId, isCompleted: false, dueAt: { lte: horizon } },
      }),
      prisma.billPayment.findMany({
        where: { userId, status: { not: "PAID" }, dueDate: { lte: horizon } },
        include: { bill: true },
      }),
      prisma.recurringExpense.findMany({
        where: {
          userId,
          isActive: true,
          nextRunDate: { gte: today, lte: horizon },
          OR: [{ endDate: null }, { endDate: { gte: now } }],
        },
        include: { category: true },
      }),
      prisma.jobApplication.findMany({
        where: {
          userId,
          deadline: { not: null, lte: horizon },
          status: { in: ["NOT_APPLIED", "APPLIED", "ASSESSMENT"] },
        },
      }),
      prisma.documentRecord.findMany({
        where: {
          userId,
          OR: [{ reminderDate: { not: null, lte: horizon } }, { expiresAt: { not: null, lte: horizon } }],
        },
      }),
      prisma.healthReminder.findMany({
        where: { userId, isCompleted: false, dueAt: { lte: horizon } },
      }),
    ]
  );

  const items: AgendaItem[] = [];
  const isOverdue = (d: Date) => d < today;

  for (const r of reminders) {
    items.push({
      id: r.id,
      kind: "reminder",
      title: r.title,
      subtitle: r.notes ?? null,
      date: r.dueAt.toISOString(),
      amount: null,
      status: r.type,
      href: "/dashboard/reminders",
      overdue: isOverdue(r.dueAt),
    });
  }

  for (const p of billPayments) {
    items.push({
      id: p.id,
      kind: "bill",
      title: p.bill.name,
      subtitle: p.bill.isVariable ? "Variable amount" : null,
      date: p.dueDate.toISOString(),
      amount: p.bill.amount ? Number(p.bill.amount) : null,
      status: p.status,
      href: "/dashboard/bills",
      overdue: p.status === "OVERDUE" || isOverdue(p.dueDate),
    });
  }

  for (const rec of recurring) {
    items.push({
      id: rec.id,
      kind: "recurring-expense",
      title: rec.note?.trim() || `${rec.category.name} (recurring)`,
      subtitle: `Auto-logs to ${rec.category.name}`,
      date: rec.nextRunDate.toISOString(),
      amount: Number(rec.amount),
      status: rec.frequency,
      href: "/dashboard/expenses",
      overdue: false,
    });
  }

  for (const j of jobApps) {
    const deadline = j.deadline as Date;
    items.push({
      id: j.id,
      kind: "job-deadline",
      title: `${j.role} @ ${j.companyName}`,
      subtitle: "Application deadline",
      date: deadline.toISOString(),
      amount: null,
      status: j.status,
      href: "/dashboard/job-applications",
      overdue: isOverdue(deadline),
    });
  }

  for (const d of documents) {
    const date = d.reminderDate ?? d.expiresAt;
    if (!date || date > horizon) continue;
    items.push({
      id: d.id,
      kind: "document",
      title: d.title,
      subtitle: d.expiresAt ? `Expires ${d.expiresAt.toISOString().slice(0, 10)}` : "Renewal reminder",
      date: date.toISOString(),
      amount: null,
      status: d.type,
      href: "/dashboard/documents",
      overdue: isOverdue(date),
    });
  }

  for (const h of healthReminders) {
    items.push({
      id: h.id,
      kind: "health",
      title: h.title,
      subtitle: h.notes ?? null,
      date: h.dueAt.toISOString(),
      amount: null,
      status: h.type,
      href: "/dashboard/health",
      overdue: isOverdue(h.dueAt),
    });
  }

  items.sort((a, b) => a.date.localeCompare(b.date));
  return items;
};

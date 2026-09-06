import prisma from "../lib/prisma.js";

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

const round2 = (value: number) => Math.round(value * 100) / 100;

const monthKey = (year: number, month: number) => `${year}-${month}`;

const shiftMonth = (year: number, month: number, delta: number) => {
  const zeroBased = month - 1 + delta;
  const y = year + Math.floor(zeroBased / 12);
  const m = ((zeroBased % 12) + 12) % 12;
  return { year: y, month: m + 1 };
};

export interface CategoryTotal {
  categoryName: string;
  total: number;
  count: number;
}

export interface SourceTotal {
  source: string;
  total: number;
  count: number;
}

export interface MonthBucket {
  year: number;
  month: number;
  label: string;
  /** Expense total for the month. */
  total: number;
  count: number;
  byCategory: CategoryTotal[];
  /** Income total for the month. */
  income: number;
  /** income - total (expense). Positive = saved money. */
  net: number;
  /** Share of income kept, 0-100, or null when there was no income. */
  savingsRatePercent: number | null;
}

const TREND_MONTHS = 6;

/**
 * Deterministic spending + income aggregates for the AI assistant. Expense and
 * income notes are deliberately excluded so no free-text (which can contain
 * names) leaves the app.
 */
export const getInsightsBundle = async (
  userId: string,
  year: number,
  month: number,
) => {
  const earliest = shiftMonth(year, month, -(TREND_MONTHS - 1));
  const rangeStart = new Date(Date.UTC(earliest.year, earliest.month - 1, 1));
  const rangeEnd = new Date(Date.UTC(year, month, 1)); // exclusive: start of month after the requested one

  const [expenses, incomes] = await Promise.all([
    prisma.expense.findMany({
      where: { userId, date: { gte: rangeStart, lt: rangeEnd } },
      include: { category: true },
      orderBy: { date: "desc" },
    }),
    prisma.income.findMany({
      where: { userId, date: { gte: rangeStart, lt: rangeEnd } },
      orderBy: { date: "desc" },
    }),
  ]);

  // Bucket every expense by calendar month.
  const buckets = new Map<string, { total: number; count: number; byCategory: Map<string, CategoryTotal> }>();
  const ensureBucket = (key: string) => {
    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = { total: 0, count: 0, byCategory: new Map() };
      buckets.set(key, bucket);
    }
    return bucket;
  };

  let biggestExpense: { amount: number; categoryName: string; date: string } | null = null;

  for (const expense of expenses) {
    const date = new Date(expense.date);
    const key = monthKey(date.getUTCFullYear(), date.getUTCMonth() + 1);
    const bucket = ensureBucket(key);
    const amount = Number(expense.amount);
    const categoryName = expense.category?.name ?? "Uncategorized";

    bucket.total += amount;
    bucket.count += 1;

    const cat = bucket.byCategory.get(categoryName) ?? { categoryName, total: 0, count: 0 };
    cat.total += amount;
    cat.count += 1;
    bucket.byCategory.set(categoryName, cat);

    const inRequestedMonth = key === monthKey(year, month);
    if (inRequestedMonth && (!biggestExpense || amount > biggestExpense.amount)) {
      biggestExpense = {
        amount: round2(amount),
        categoryName,
        date: date.toISOString().slice(0, 10),
      };
    }
  }

  // Bucket every income by calendar month.
  const incomeBuckets = new Map<string, { total: number; count: number; bySource: Map<string, SourceTotal> }>();
  for (const income of incomes) {
    const date = new Date(income.date);
    const key = monthKey(date.getUTCFullYear(), date.getUTCMonth() + 1);
    let bucket = incomeBuckets.get(key);
    if (!bucket) {
      bucket = { total: 0, count: 0, bySource: new Map() };
      incomeBuckets.set(key, bucket);
    }
    const amount = Number(income.amount);
    bucket.total += amount;
    bucket.count += 1;
    const src = bucket.bySource.get(income.source) ?? { source: income.source, total: 0, count: 0 };
    src.total += amount;
    src.count += 1;
    bucket.bySource.set(income.source, src);
  }

  const buildMonth = (y: number, m: number): MonthBucket => {
    const bucket = buckets.get(monthKey(y, m));
    const incomeBucket = incomeBuckets.get(monthKey(y, m));
    const byCategory = bucket
      ? Array.from(bucket.byCategory.values())
          .map((c) => ({ ...c, total: round2(c.total) }))
          .sort((a, b) => b.total - a.total)
      : [];
    const expenseTotal = round2(bucket?.total ?? 0);
    const income = round2(incomeBucket?.total ?? 0);
    return {
      year: y,
      month: m,
      label: `${MONTH_NAMES[m - 1]} ${y}`,
      total: expenseTotal,
      count: bucket?.count ?? 0,
      byCategory,
      income,
      net: round2(income - expenseTotal),
      savingsRatePercent: income > 0 ? round2(((income - expenseTotal) / income) * 100) : null,
    };
  };

  const trend: {
    year: number;
    month: number;
    label: string;
    total: number;
    income: number;
    net: number;
  }[] = [];
  for (let i = TREND_MONTHS - 1; i >= 0; i--) {
    const { year: y, month: m } = shiftMonth(year, month, -i);
    const b = buildMonth(y, m);
    trend.push({ year: y, month: m, label: b.label, total: b.total, income: b.income, net: b.net });
  }

  const thisMonth = buildMonth(year, month);
  const prev = shiftMonth(year, month, -1);
  const prevMonth = buildMonth(prev.year, prev.month);

  const monthOverMonth = {
    changeAmount: round2(thisMonth.total - prevMonth.total),
    changePercent:
      prevMonth.total > 0
        ? round2(((thisMonth.total - prevMonth.total) / prevMonth.total) * 100)
        : null,
  };

  const incomeMonthOverMonth = {
    changeAmount: round2(thisMonth.income - prevMonth.income),
    changePercent:
      prevMonth.income > 0
        ? round2(((thisMonth.income - prevMonth.income) / prevMonth.income) * 100)
        : null,
  };

  const average = (pick: (t: (typeof trend)[number]) => number, filter: (t: (typeof trend)[number]) => boolean) => {
    const rows = trend.filter(filter);
    return rows.length > 0 ? round2(rows.reduce((sum, t) => sum + pick(t), 0) / rows.length) : 0;
  };

  const activeMonths = trend.filter((t) => t.total > 0 || t.income > 0);

  const topIncomeSourceThisMonth =
    Array.from(incomeBuckets.get(monthKey(year, month))?.bySource.values() ?? [])
      .map((s) => ({ ...s, total: round2(s.total) }))
      .sort((a, b) => b.total - a.total)[0] ?? null;

  return {
    currency: "BDT",
    currencySymbol: "৳",
    thisMonth,
    prevMonth,
    monthOverMonth,
    incomeMonthOverMonth,
    trend,
    averageMonthlyTotal: average((t) => t.total, (t) => t.total > 0),
    averageMonthlyIncome: average((t) => t.income, (t) => t.income > 0),
    averageMonthlyNet: activeMonths.length > 0
      ? round2(activeMonths.reduce((sum, t) => sum + t.net, 0) / activeMonths.length)
      : 0,
    topCategoryThisMonth: thisMonth.byCategory[0] ?? null,
    biggestExpenseThisMonth: biggestExpense,
    topIncomeSourceThisMonth,
  };
};

export type InsightsBundle = Awaited<ReturnType<typeof getInsightsBundle>>;

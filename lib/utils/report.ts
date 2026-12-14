import { ACCUMULATION_CATEGORY_ID, STOCK_CATEGORY_ID } from "@/lib/constants";
import type { ExpandedTransaction } from "@/lib/schemas/transaction";
import { getDaysInMonth } from "@/lib/utils/dates";

export interface YearMonth {
  year: number;
  /** 1–12 */
  month: number;
}

export interface DateParts extends YearMonth {
  day: number;
}

export function previousMonth({ year, month }: YearMonth): YearMonth {
  return month === 1 ? { year: year - 1, month: 12 } : { year, month: month - 1 };
}

export function nextMonth({ year, month }: YearMonth): YearMonth {
  return month === 12 ? { year: year + 1, month: 1 } : { year, month: month + 1 };
}

/** Orders two months: negative when `a` comes before `b`. */
export function compareMonths(a: YearMonth, b: YearMonth): number {
  return a.year !== b.year ? a.year - b.year : a.month - b.month;
}

export function dateParts(iso: string): DateParts {
  return {
    year: parseInt(iso.slice(0, 4), 10),
    month: parseInt(iso.slice(5, 7), 10),
    day: parseInt(iso.slice(8, 10), 10),
  };
}

/**
 * Running total of the expenses of one month, one entry per day (cents).
 * `uptoDay` stops the series early (the current month ends "today").
 */
export function cumulativeExpensesByDay(
  transactions: ExpandedTransaction[],
  year: number,
  month: number,
  uptoDay?: number
): number[] {
  const days = Math.min(uptoDay ?? Infinity, getDaysInMonth(year, month));
  const daily = new Array<number>(Math.max(days, 0)).fill(0);
  const prefix = `${year}-${String(month).padStart(2, "0")}-`;
  for (const tx of transactions) {
    if (tx.type !== "expense" || !tx.date.startsWith(prefix)) continue;
    const day = parseInt(tx.date.slice(8, 10), 10);
    if (day >= 1 && day <= days) daily[day - 1] += tx.amount;
  }
  let total = 0;
  return daily.map((amount) => (total += amount));
}

export interface TopExpense {
  /** Unique per row (occurrence id). */
  id: string;
  /** Transaction to open with `/transactions?tx=`; null for plan/stock entries. */
  transactionId: string | null;
  date: string;
  amount: number;
  notes: string;
  categoryId: string | null;
}

/** The biggest expenses, largest first (ties: most recent first). */
export function topExpenses(
  transactions: ExpandedTransaction[],
  limit = 5
): TopExpense[] {
  return transactions
    .filter((tx) => tx.type === "expense")
    .sort((a, b) => b.amount - a.amount || b.date.localeCompare(a.date))
    .slice(0, limit)
    .map((tx) => {
      const synthetic =
        tx.categoryId === ACCUMULATION_CATEGORY_ID || tx.categoryId === STOCK_CATEGORY_ID;
      return {
        id: tx.occurrenceId,
        transactionId: synthetic ? null : tx.sourceTransactionId || tx.id,
        date: tx.date,
        amount: tx.amount,
        notes: tx.notes ?? "",
        categoryId: tx.categoryId ?? null,
      };
    });
}

/** Relative change in percent, or null when there is nothing to compare with. */
export function percentChange(current: number, previous: number): number | null {
  if (previous === 0) return null;
  return ((current - previous) / Math.abs(previous)) * 100;
}

/** Share of income left after expenses, in whole percent; null without income. */
export function savingsRate(income: number, expense: number): number | null {
  if (income <= 0) return null;
  return Math.round(((income - expense) / income) * 100);
}

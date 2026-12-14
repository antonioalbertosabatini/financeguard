import type { getAnnualReport, getMonthlyReport } from "@/lib/actions/transactions";

export type MonthlyReport = Awaited<ReturnType<typeof getMonthlyReport>>;
export type AnnualReport = Awaited<ReturnType<typeof getAnnualReport>>;
export type CategoryAmount = MonthlyReport["expensesByCategory"][number];
export type ReportTopExpense = MonthlyReport["topExpenses"][number];
export type MonthTrend = AnnualReport["monthlyTrend"][number];

/** Totals of one period, current or previous. */
export interface PeriodTotals {
  income: number;
  expense: number;
  net: number;
  expensesByCategory: CategoryAmount[];
}

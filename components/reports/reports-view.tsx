"use client";

import { useMemo } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { AnnualTrend } from "@/components/reports/annual-trend";
import { CategorySummary } from "@/components/reports/category-summary";
import { CumulativeSpendingChart } from "@/components/reports/cumulative-spending-chart";
import { PeriodNavigator } from "@/components/reports/period-navigator";
import { ReportKpis } from "@/components/reports/report-kpis";
import { TopExpenses } from "@/components/reports/top-expenses";
import { TopMonths } from "@/components/reports/top-months";
import type { AnnualReport, MonthlyReport } from "@/components/reports/types";
import type { useReportPeriod } from "@/hooks/use-report-period";
import { useKeyboardShortcuts } from "@/hooks/use-keyboard-shortcuts";
import { getMonthLabelsFull } from "@/lib/i18n/translate";
import { formatDate, getDaysInMonth, toISODate } from "@/lib/utils/dates";
import { percentChange } from "@/lib/utils/report";
import { cn } from "@/lib/utils";
import { useI18n } from "@/providers/i18n-provider";

type Period = ReturnType<typeof useReportPeriod>;

interface ReportsViewProps {
  period: Period;
  annual: AnnualReport;
  monthly: MonthlyReport;
}

export function ReportsView({ period, annual, monthly }: ReportsViewProps) {
  const { t, language } = useI18n();
  const monthFull = useMemo(() => getMonthLabelsFull(language), [language]);
  const currency = annual.settings.defaultCurrency;
  const { view, year, month } = period;
  const isMonth = view === "month";

  useKeyboardShortcuts([
    { keys: "arrowleft", handler: period.prev },
    { keys: "arrowright", handler: period.next },
  ]);

  // While the next period loads the previous data stays on screen, dimmed.
  const monthlyStale = monthly.year !== year || monthly.month !== month;
  const annualStale = annual.year !== year;

  /** Formats a date of the shown period with a language-aware pattern. */
  const fmt = (y: number, m: number, d: number, key: "dayMonthPattern" | "dayMonthShortPattern") =>
    formatDate(toISODate(y, m, d), t(`reports.${key}`), language);
  const monthName = (y: number, m: number) => formatDate(toISODate(y, m, 1), "MMMM", language);

  const prev = monthly.previous;
  const { todayDay } = monthly;
  const monthLabel = monthFull[monthly.month - 1];
  const vsLabel = t("reports.vsPrevious", {
    period: isMonth ? monthName(prev.year, prev.month) : year - 1,
  });

  const subtitle = isMonth
    ? todayDay === null
      ? t("reports.monthClosed", { days: getDaysInMonth(monthly.year, monthly.month) })
      : todayDay === 0
        ? t("reports.monthFuture")
        : t("reports.monthInProgress")
    : annual.isFuture
      ? t("reports.yearFuture")
      : annual.isCurrent
        ? t("reports.yearInProgress")
        : t("reports.yearClosed");

  const insight = useMemo(() => {
    const { current, previous } = monthly.cumulative;
    const previousName = monthName(prev.year, prev.month);
    if (todayDay === 0) return t("reports.insightFuture", { month: monthLabel });
    // In the month in progress compare what is spent so far with the same day of last month.
    const spent = todayDay !== null ? current[todayDay - 1] ?? 0 : current.at(-1) ?? 0;
    const prevAtSameDay =
      todayDay !== null
        ? previous[Math.min(todayDay, previous.length) - 1] ?? 0
        : previous.at(-1) ?? 0;
    if (prevAtSameDay === 0) return t("reports.insightNoPrevious", { previous: previousName });
    const change = Math.round(percentChange(spent, prevAtSameDay) ?? 0);
    const percent = Math.abs(change);
    if (todayDay !== null) {
      const date = fmt(monthly.year, monthly.month, todayDay, "dayMonthPattern");
      if (change === 0) return t("reports.insightInProgressSame", { date, previous: previousName });
      return t(change > 0 ? "reports.insightInProgressMore" : "reports.insightInProgressLess", {
        date,
        percent,
        previous: previousName,
      });
    }
    if (change === 0) return t("reports.insightClosedSame", { month: monthLabel, previous: previousName });
    return t(change > 0 ? "reports.insightClosedMore" : "reports.insightClosedLess", {
      month: monthLabel,
      percent,
      previous: previousName,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [monthly, language, t, monthLabel]);

  /** Transactions filtered by one category over the shown period. */
  const categoryHref = (categoryId: string) => {
    const params = new URLSearchParams({ year: String(year), category: categoryId });
    if (isMonth) {
      params.set("from", toISODate(year, month, 1));
      params.set("to", toISODate(year, month, getDaysInMonth(year, month)));
    }
    return `/transactions?${params.toString()}`;
  };

  const openMonth = (m: number) => period.goTo({ year, month: m });
  const current = isMonth ? monthly : annual;
  const previous = isMonth ? monthly.previous : annual.previous;
  const stale = isMonth ? monthlyStale : annualStale;

  return (
    <div className="space-y-4 sm:space-y-5">
      <PageHeader title={t("reports.title")} description={t("reports.description")} />

      <div className={cn("transition-opacity", annualStale && isMonth && "[&_.scroll-x-hidden]:opacity-60")}>
        <PeriodNavigator period={period} subtitle={subtitle} months={annual.monthlyTrend} currency={currency} />
      </div>

      <div
        aria-busy={stale}
        className={cn("space-y-4 transition-opacity duration-200 sm:space-y-5", stale && "opacity-60")}
      >
        <ReportKpis
          current={current}
          previous={previous}
          vsLabel={vsLabel}
          currency={currency}
        />

        {!isMonth && (
          <AnnualTrend months={annual.monthlyTrend} currency={currency} onSelectMonth={openMonth} />
        )}

        <div className="grid grid-cols-1 items-start gap-4 sm:gap-5 lg:grid-cols-2">
          <CategorySummary
            categories={current.expensesByCategory}
            previous={previous.expensesByCategory}
            changeLabel={t("reports.changeVs", {
              period: isMonth ? monthName(prev.year, prev.month) : year - 1,
            })}
            hrefFor={categoryHref}
            currency={currency}
          />

          <div className="space-y-4 sm:space-y-5">
            {isMonth ? (
              <>
                <CumulativeSpendingChart
                  current={monthly.cumulative.current}
                  previous={monthly.cumulative.previous}
                  todayDay={todayDay}
                  currentName={todayDay ? t("reports.toDate", { month: monthLabel }) : monthLabel}
                  previousName={monthFull[prev.month - 1]}
                  insight={insight}
                  currency={currency}
                />
                <TopExpenses
                  items={monthly.topExpenses}
                  description={t("reports.topExpensesDescription", {
                    month: monthName(monthly.year, monthly.month),
                  })}
                  currency={currency}
                />
              </>
            ) : (
              <TopMonths
                months={annual.monthlyTrend}
                currentMonth={annual.isCurrent ? period.today.month : null}
                currency={currency}
                onSelectMonth={openMonth}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

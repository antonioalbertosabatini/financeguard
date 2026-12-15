"use client";

import { useMemo } from "react";
import { CalendarDays } from "lucide-react";
import { Amount } from "@/components/common/amount";
import { EmptyState } from "@/components/common/empty-state";
import type { MonthTrend } from "@/components/reports/types";
import { useFormatCents } from "@/hooks/use-format-cents";
import { getMonthLabelsFull } from "@/lib/i18n/translate";
import { cn } from "@/lib/utils";
import { useI18n } from "@/providers/i18n-provider";

interface TopMonthsProps {
  months: MonthTrend[];
  /** Month in progress, marked as such (null for closed years). */
  currentMonth: number | null;
  currency: string;
  onSelectMonth: (month: number) => void;
  className?: string;
}

/** The five months with the highest spending; each opens its monthly report. */
export function TopMonths({ months, currentMonth, currency, onSelectMonth, className }: TopMonthsProps) {
  const { t, language } = useI18n();
  const formatCents = useFormatCents();
  const monthFull = useMemo(() => getMonthLabelsFull(language), [language]);

  const ranked = months
    .filter((m) => m.expense > 0)
    .sort((a, b) => b.expense - a.expense)
    .slice(0, 5);
  const max = ranked[0]?.expense ?? 1;

  return (
    <section className={cn("rounded-xl border border-border bg-card shadow-soft", className)}>
      <div className="px-4 pt-4 pb-2 sm:px-6 sm:pt-6">
        <h2 className="text-section">{t("reports.topMonths")}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{t("reports.trendHint")}</p>
      </div>
      {ranked.length === 0 ? (
        <EmptyState variant="plain" icon={CalendarDays} title={t("reports.noExpenses")} className="py-8" />
      ) : (
        <ol className="px-1.5 pb-2 sm:px-3 sm:pb-3">
          {ranked.map((m, i) => {
            const name = monthFull[m.month - 1];
            return (
              <li key={m.month}>
                <button
                  type="button"
                  onClick={() => onSelectMonth(m.month)}
                  className="pressable flex w-full items-center gap-3 rounded-lg px-2.5 py-2.5 text-left outline-none hover:bg-surface-2 focus-visible:bg-surface-2"
                >
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-danger-soft text-sm font-bold text-danger tabular-nums">
                    {i + 1}
                  </span>
                  <span className="min-w-0 flex-1 space-y-1">
                    <span className="flex items-baseline justify-between gap-3">
                      <span className="truncate text-[0.9375rem] font-semibold">
                        {name}
                        {m.month === currentMonth && (
                          <span className="font-normal text-muted-foreground"> · {t("reports.inProgress")}</span>
                        )}
                      </span>
                      <Amount cents={m.expense} currency={currency} className="text-[0.9375rem] font-semibold" />
                    </span>
                    <span className="flex items-center gap-2.5">
                      <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-2">
                        <span
                          className="block h-full rounded-full bg-[var(--chart-expense)] transition-[width] duration-700"
                          style={{ width: `${(m.expense / max) * 100}%` }}
                        />
                      </span>
                      <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                        {t("reports.topMonthsIncome", { amount: formatCents(m.income, currency) })}
                      </span>
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

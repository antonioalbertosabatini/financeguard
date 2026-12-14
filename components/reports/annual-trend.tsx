"use client";

import { useMemo } from "react";
import { chartColors } from "@/components/charts/chart-theme";
import type { MonthTrend } from "@/components/reports/types";
import { useFormatCents } from "@/hooks/use-format-cents";
import { getMonthLabels, getMonthLabelsFull } from "@/lib/i18n/translate";
import { cn } from "@/lib/utils";
import { useI18n } from "@/providers/i18n-provider";

interface AnnualTrendProps {
  months: MonthTrend[];
  currency: string;
  onSelectMonth: (month: number) => void;
  className?: string;
}

/**
 * Income and expense bars for each month. Every month is a button that opens
 * its monthly report, so the chart doubles as a month picker.
 */
export function AnnualTrend({ months, currency, onSelectMonth, className }: AnnualTrendProps) {
  const { t, language } = useI18n();
  const formatCents = useFormatCents();
  const monthShort = useMemo(() => getMonthLabels(language), [language]);
  const monthFull = useMemo(() => getMonthLabelsFull(language), [language]);
  const max = Math.max(1, ...months.map((m) => Math.max(m.income, m.expense)));

  return (
    <section
      className={cn(
        "space-y-4 rounded-xl border border-border bg-card p-4 shadow-soft sm:p-6",
        className
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-section">{t("reports.trendTitle")}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{t("reports.trendHint")}</p>
        </div>
        <div className="flex items-center gap-3 text-xs font-medium text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-[3px]" style={{ background: chartColors.income }} />
            {t("reports.income")}
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-[3px]" style={{ background: chartColors.expense }} />
            {t("reports.expense")}
          </span>
        </div>
      </div>

      <div className="grid h-40 grid-cols-12 gap-0.5 sm:h-48 sm:gap-2">
        {months.map((m, i) => {
          const label = monthFull[i];
          return (
            <button
              key={m.month}
              type="button"
              onClick={() => onSelectMonth(m.month)}
              aria-label={t("reports.trendMonthAria", {
                month: label,
                income: formatCents(m.income, currency),
                expense: formatCents(m.expense, currency),
              })}
              title={label}
              className="pressable flex min-w-0 flex-col items-center justify-end gap-1.5 rounded-lg py-1.5 outline-none hover:bg-surface-2 focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="flex min-h-0 flex-1 items-end gap-0.5" aria-hidden="true">
                {[
                  { value: m.income, color: chartColors.income },
                  { value: m.expense, color: chartColors.expense },
                ].map((bar, k) => (
                  <span
                    key={k}
                    className="block w-2 rounded-t-[4px] rounded-b-[1px] transition-[height] duration-700 sm:w-3.5 lg:w-4"
                    style={{
                      height: `${bar.value > 0 ? Math.max((bar.value / max) * 100, 1.5) : 0}%`,
                      backgroundColor: bar.color,
                    }}
                  />
                ))}
              </span>
              <span className="text-[0.6875rem] font-semibold text-muted-foreground">
                <span className="sm:hidden">{monthShort[i].charAt(0)}</span>
                <span className="hidden sm:inline">{monthShort[i]}</span>
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

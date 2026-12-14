"use client";

import Link from "next/link";
import { ChevronRight, Receipt } from "lucide-react";
import { Amount } from "@/components/common/amount";
import { CategoryBadgeIcon } from "@/components/common/category-badge-icon";
import { EmptyState } from "@/components/common/empty-state";
import type { ReportTopExpense } from "@/components/reports/types";
import { useYearHref } from "@/hooks/use-year-href";
import { formatDate } from "@/lib/utils/dates";
import { cn } from "@/lib/utils";
import { useI18n } from "@/providers/i18n-provider";

interface TopExpensesProps {
  items: ReportTopExpense[];
  /** "Le 5 uscite più alte di dicembre" */
  description: string;
  currency: string;
  className?: string;
}

/** The largest expenses of the period; each row opens the transaction. */
export function TopExpenses({ items, description, currency, className }: TopExpensesProps) {
  const { t, language } = useI18n();
  const withYear = useYearHref();

  return (
    <section className={cn("rounded-xl border border-border bg-card shadow-soft", className)}>
      <div className="px-4 pt-4 pb-2 sm:px-6 sm:pt-6">
        <h2 className="text-section">{t("reports.topExpenses")}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{description}</p>
      </div>
      {items.length === 0 ? (
        <EmptyState variant="plain" icon={Receipt} title={t("reports.noExpenses")} className="py-8" />
      ) : (
        <ul className="px-1.5 pb-2 sm:px-3 sm:pb-3">
          {items.map((item) => {
            const title = item.notes.trim() || item.categoryName || t("palette.uncategorized");
            const date = formatDate(item.date, t("reports.dayMonthShortPattern"), language);
            const subtitle = [item.notes.trim() ? item.categoryName : null, date]
              .filter(Boolean)
              .join(" · ");
            const content = (
              <>
                <CategoryBadgeIcon icon={item.categoryIcon} color={item.categoryColor} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[0.9375rem] font-semibold">{title}</span>
                  <span className="block truncate text-[0.8125rem] text-muted-foreground">
                    {subtitle}
                  </span>
                </span>
                <Amount
                  cents={item.amount}
                  currency={currency}
                  kind="expense"
                  className="text-[0.9375rem] font-semibold text-foreground"
                />
                <ChevronRight
                  className={cn(
                    "-mr-1 hidden size-4 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 sm:block",
                    !item.transactionId && "invisible"
                  )}
                  aria-hidden="true"
                />
              </>
            );
            const rowClass = "group flex items-center gap-3 rounded-lg px-2.5 py-2.5";
            return (
              <li key={item.id}>
                {item.transactionId ? (
                  <Link
                    href={withYear(`/transactions?tx=${encodeURIComponent(item.transactionId)}`)}
                    className={cn(
                      rowClass,
                      "pressable outline-none hover:bg-surface-2 focus-visible:bg-surface-2"
                    )}
                  >
                    {content}
                  </Link>
                ) : (
                  <div className={rowClass}>{content}</div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

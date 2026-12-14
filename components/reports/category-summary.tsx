"use client";

import Link from "next/link";
import { ChevronRight, PieChart as PieIcon } from "lucide-react";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { ChartTooltip } from "@/components/charts/chart-tooltip";
import { chartDonut } from "@/components/charts/chart-theme";
import { Amount } from "@/components/common/amount";
import { EmptyState } from "@/components/common/empty-state";
import { DeltaBadge } from "@/components/reports/delta-badge";
import type { CategoryAmount } from "@/components/reports/types";
import { useFormatCents } from "@/hooks/use-format-cents";
import { useIsMobile } from "@/hooks/use-is-mobile";
import { ACCUMULATION_CATEGORY_ID, STOCK_CATEGORY_ID } from "@/lib/constants";
import { percentChange } from "@/lib/utils/report";
import { cn } from "@/lib/utils";
import { useI18n } from "@/providers/i18n-provider";

/** Plan and stock contributions have no transactions to filter. */
const NOT_LINKABLE = new Set([ACCUMULATION_CATEGORY_ID, STOCK_CATEGORY_ID]);

interface CategorySummaryProps {
  categories: CategoryAmount[];
  previous: CategoryAmount[];
  /** "Variazione vs novembre" */
  changeLabel: string;
  /** Builds the link to the transactions filtered by one category. */
  hrefFor: (categoryId: string) => string;
  currency: string;
  className?: string;
}

/** Donut with the total in the middle, beside a ranked list with shares and changes. */
export function CategorySummary({
  categories,
  previous,
  changeLabel,
  hrefFor,
  currency,
  className,
}: CategorySummaryProps) {
  const { t } = useI18n();
  const isMobile = useIsMobile();
  const formatCents = useFormatCents();

  const items = categories.filter((c) => c.amount > 0);
  const total = items.reduce((sum, c) => sum + c.amount, 0);
  const previousById = new Map(previous.map((c) => [c.categoryId, c.amount]));

  return (
    <section
      className={cn(
        "space-y-4 rounded-xl border border-border bg-card p-4 shadow-soft sm:p-6",
        className
      )}
    >
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-section">{t("reports.byCategory")}</h2>
        {items.length > 0 && (
          <span className="text-right text-xs text-muted-foreground">{changeLabel}</span>
        )}
      </div>

      {items.length === 0 ? (
        <EmptyState variant="plain" icon={PieIcon} title={t("reports.noExpenses")} className="py-8" />
      ) : (
        <div className="flex flex-col items-center gap-5 xl:flex-row">
          <div className="relative size-44 shrink-0">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie {...chartDonut} data={items} dataKey="amount" nameKey="name">
                  {items.map((c) => (
                    <Cell key={c.categoryId} fill={c.color} />
                  ))}
                </Pie>
                <Tooltip
                  trigger={isMobile ? "click" : "hover"}
                  content={<ChartTooltip currency={currency} valueScale={1} hideLabel />}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-xs text-muted-foreground">{t("reports.total")}</span>
              <Amount cents={total} currency={currency} className="text-base font-bold" />
            </div>
          </div>

          <ul className="w-full min-w-0 flex-1 space-y-0.5">
            {items.map((c) => {
              const share = total > 0 ? (c.amount / total) * 100 : 0;
              const change = percentChange(c.amount, previousById.get(c.categoryId) ?? 0);
              const linkable = !NOT_LINKABLE.has(c.categoryId);
              const content = (
                <>
                  <span className="flex w-full items-center gap-2.5">
                    <span
                      className="size-2.5 shrink-0 rounded-[3px]"
                      style={{ backgroundColor: c.color }}
                      aria-hidden="true"
                    />
                    <span className="min-w-0 flex-1 truncate text-sm font-semibold">{c.name}</span>
                    <Amount cents={c.amount} currency={currency} className="text-sm font-bold" />
                    <ChevronRight
                      className={cn("size-4 shrink-0 text-muted-foreground", !linkable && "invisible")}
                      aria-hidden="true"
                    />
                  </span>
                  <span className="flex w-full items-center gap-2.5">
                    <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-2">
                      <span
                        className="block h-full rounded-full transition-[width] duration-700"
                        style={{ width: `${share}%`, backgroundColor: c.color }}
                      />
                    </span>
                    <span className="w-9 text-right text-xs text-muted-foreground tabular-nums">
                      {Math.round(share)}%
                    </span>
                    <DeltaBadge
                      change={change}
                      goodWhenUp={false}
                      variant="text"
                      className="w-14 justify-end"
                    />
                  </span>
                </>
              );
              const rowClass = "flex w-full flex-col gap-1.5 rounded-lg px-2.5 py-2.5";
              return (
                <li key={c.categoryId}>
                  {linkable ? (
                    <Link
                      href={hrefFor(c.categoryId)}
                      aria-label={t("reports.openCategory", {
                        name: c.name,
                        amount: formatCents(c.amount, currency),
                      })}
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
        </div>
      )}
    </section>
  );
}

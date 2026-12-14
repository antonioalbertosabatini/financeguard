"use client";

import { useMemo } from "react";
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ChartTooltip } from "@/components/charts/chart-tooltip";
import { chartAxis, chartColors, chartGrid, chartLine, formatCompact } from "@/components/charts/chart-theme";
import { useIsMobile } from "@/hooks/use-is-mobile";
import { useAmountVisibility } from "@/providers/amount-visibility-provider";
import { useFormattingLocale, useI18n } from "@/providers/i18n-provider";
import { cn } from "@/lib/utils";

interface CumulativeSpendingChartProps {
  /** Running totals in cents for the whole month, future-dated entries included. */
  current: number[];
  previous: number[];
  /**
   * Last day already lived (today for the current month, 0 for a future one,
   * null for a past month). Days after it are drawn dashed as "scheduled".
   */
  todayDay: number | null;
  currentName: string;
  previousName: string;
  /** One-line reading of the chart ("Al 14 dicembre hai speso il 10% in più…"). */
  insight: string;
  currency: string;
  className?: string;
}

/** Spending accumulated day by day, against the previous month (dashed). */
export function CumulativeSpendingChart({
  current,
  previous,
  todayDay,
  currentName,
  previousName,
  insight,
  currency,
  className,
}: CumulativeSpendingChartProps) {
  const { t } = useI18n();
  const locale = useFormattingLocale();
  const isMobile = useIsMobile();
  const { amountsHidden } = useAmountVisibility();

  const scheduledName = t("reports.scheduled");
  const days = Math.max(current.length, previous.length);
  // Split the month at today: spent so far (solid) and scheduled (dashed),
  // sharing today's point so the two lines join.
  const splitDay = todayDay ?? current.length;
  const hasSpent = splitDay > 0;
  const hasScheduled =
    splitDay < current.length &&
    (current.at(-1) ?? 0) > (splitDay > 0 ? current[splitDay - 1] : 0);
  const data = useMemo(
    () =>
      Array.from({ length: days }, (_, i) => {
        const day = i + 1;
        const value = current[i] !== undefined ? current[i] / 100 : undefined;
        return {
          day,
          [currentName]: hasSpent && day <= splitDay ? value : undefined,
          [scheduledName]: hasScheduled && day >= Math.max(splitDay, 1) ? value : undefined,
          [previousName]: previous[i] !== undefined ? previous[i] / 100 : undefined,
        };
      }),
    [days, current, previous, currentName, previousName, scheduledName, splitDay, hasSpent, hasScheduled]
  );
  const ticks = [1, 8, 15, 22, days];

  return (
    <section
      className={cn(
        "space-y-3 rounded-xl border border-border bg-card p-4 shadow-soft sm:p-6",
        className
      )}
    >
      <div>
        <h2 className="text-section">{t("reports.cumulativeTitle")}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{insight}</p>
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs font-medium text-muted-foreground">
        {hasSpent && (
          <span className="flex items-center gap-1.5">
            <span className="h-[3px] w-4 rounded-full bg-primary" aria-hidden="true" />
            {currentName}
          </span>
        )}
        {hasScheduled && (
          <span className="flex items-center gap-1.5">
            <span className="w-4 border-t-[3px] border-dashed border-primary/60" aria-hidden="true" />
            {scheduledName}
          </span>
        )}
        <span className="flex items-center gap-1.5">
          <span className="w-4 border-t-2 border-dashed border-muted-foreground" aria-hidden="true" />
          {previousName}
        </span>
      </div>
      <div className="h-[220px]" role="img" aria-label={t("reports.cumulativeChartAria")}>
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid {...chartGrid} />
            <XAxis {...chartAxis} dataKey="day" ticks={ticks} interval={0} />
            <YAxis
              {...chartAxis}
              width={isMobile ? 40 : 46}
              tickFormatter={(v) => (amountsHidden ? "••" : formatCompact(Number(v), locale))}
            />
            <Tooltip
              trigger={isMobile ? "click" : "hover"}
              cursor={{ stroke: chartColors.grid }}
              content={
                <ChartTooltip
                  currency={currency}
                  labelFormatter={(day) => t("reports.dayLabel", { day })}
                />
              }
            />
            <Line
              {...chartLine}
              dataKey={previousName}
              type="monotone"
              stroke={chartColors.axis}
              strokeWidth={1.5}
              strokeDasharray="4 4"
              activeDot={{ r: 4, strokeWidth: 0 }}
            />
            {hasScheduled && (
              <Line
                {...chartLine}
                dataKey={scheduledName}
                type="monotone"
                stroke={chartColors.primary}
                strokeOpacity={0.6}
                strokeDasharray="6 4"
                activeDot={{ r: 4, strokeWidth: 0 }}
              />
            )}
            <Area
              dataKey={currentName}
              type="monotone"
              stroke={chartColors.primary}
              strokeWidth={chartLine.strokeWidth}
              fill={chartColors.primary}
              fillOpacity={0.1}
              dot={false}
              activeDot={chartLine.activeDot}
              animationDuration={chartLine.animationDuration}
              connectNulls={false}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}

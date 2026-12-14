"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { MonthTrend } from "@/components/reports/types";
import type { useReportPeriod } from "@/hooks/use-report-period";
import { useFormatCents } from "@/hooks/use-format-cents";
import { getMonthLabels, getMonthLabelsFull } from "@/lib/i18n/translate";
import { cn } from "@/lib/utils";
import { useI18n } from "@/providers/i18n-provider";

type Period = ReturnType<typeof useReportPeriod>;

interface PeriodNavigatorProps {
  period: Period;
  /** Second line under the period name ("Mese in corso · al 14 dicembre"). */
  subtitle: string;
  /** Months of the selected year, for the chip strip. */
  months: MonthTrend[];
  currency: string;
}

/**
 * Month | Year switch, ‹ period › arrows, a quick picker on the period name
 * and, in the month view, a strip of the 12 months with a mini net bar.
 */
export function PeriodNavigator({ period, subtitle, months, currency }: PeriodNavigatorProps) {
  const { t, language } = useI18n();
  const formatCents = useFormatCents();
  const monthShort = useMemo(() => getMonthLabels(language), [language]);
  const monthFull = useMemo(() => getMonthLabelsFull(language), [language]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerYear, setPickerYear] = useState(period.year);

  const { view, year, month } = period;
  const isMonth = view === "month";
  const label = isMonth ? `${monthFull[month - 1]} ${year}` : String(year);

  const nets = months.map((m) => m.income - m.expense);
  const maxAbs = Math.max(1, ...nets.map((n) => Math.abs(n)));

  // Keep the selected chip centred in the (mobile) scrolling strip, also when
  // the strip starts scrolling after a resize.
  const stripRef = useRef<HTMLDivElement>(null);
  const firstScroll = useRef(true);
  useEffect(() => {
    const strip = stripRef.current;
    if (!strip) return;
    const center = (behavior: ScrollBehavior) => {
      const chip = strip.querySelector<HTMLElement>('[aria-current="date"]');
      if (!chip || strip.scrollWidth <= strip.clientWidth) return;
      const chipBox = chip.getBoundingClientRect();
      const stripBox = strip.getBoundingClientRect();
      strip.scrollTo({
        left:
          strip.scrollLeft +
          (chipBox.left - stripBox.left) -
          (strip.clientWidth - chipBox.width) / 2,
        behavior,
      });
    };
    center(firstScroll.current ? "auto" : "smooth");
    firstScroll.current = false;
    // The observer also fires once right away: skip that call.
    let observed = false;
    const observer = new ResizeObserver(() => {
      if (observed) center("auto");
      observed = true;
    });
    observer.observe(strip);
    return () => observer.disconnect();
  }, [month, year, view]);

  const years = useMemo(() => {
    const list: number[] = [];
    for (let y = period.maxYear; y >= period.minYear; y--) list.push(y);
    return list;
  }, [period.maxYear, period.minYear]);

  return (
    <div className="space-y-3 rounded-xl border border-border bg-card p-3 shadow-soft">
      <div className="flex flex-wrap items-center gap-2.5">
        <div
          role="group"
          aria-label={t("reports.periodType")}
          className="flex flex-1 rounded-lg bg-surface-2 p-[3px] md:flex-none"
        >
          {(["month", "year"] as const).map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={view === v}
              onClick={() => period.setView(v)}
              className={cn(
                "pressable h-9 min-w-21 flex-1 rounded-[0.625rem] px-4 text-sm font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring",
                view === v
                  ? "bg-card text-foreground shadow-soft"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {v === "month" ? t("reports.viewMonth") : t("reports.viewYear")}
            </button>
          ))}
        </div>

        <div className="order-3 mx-auto flex w-full min-w-0 items-center justify-between gap-2 md:order-2 md:w-auto md:max-w-md md:flex-1">
          <Button
            variant="outline"
            size="icon"
            className="size-11 shrink-0 rounded-full"
            aria-label={isMonth ? t("reports.prevMonth") : t("reports.prevYear")}
            disabled={!period.canPrev}
            onClick={period.prev}
          >
            <ChevronLeft className="size-5" />
          </Button>

          <Popover
            open={pickerOpen}
            onOpenChange={(open) => {
              setPickerOpen(open);
              if (open) setPickerYear(year);
            }}
          >
            <PopoverTrigger asChild>
              <button
                type="button"
                aria-label={`${t("reports.choosePeriod")}: ${label}`}
                className="pressable flex min-w-0 flex-1 flex-col items-center rounded-lg px-2 py-1 outline-none hover:bg-surface-2 focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="flex items-center gap-1.5 text-xl font-bold tracking-tight tabular-nums">
                  <span className="truncate">{label}</span>
                  <ChevronDown className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                </span>
                <span className="truncate text-xs text-muted-foreground">{subtitle}</span>
              </button>
            </PopoverTrigger>
            <PopoverContent align="center" className="w-72 p-3">
              {isMonth ? (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="rounded-full"
                      aria-label={t("reports.prevYear")}
                      disabled={pickerYear <= period.minYear}
                      onClick={() => setPickerYear((y) => y - 1)}
                    >
                      <ChevronLeft />
                    </Button>
                    <span className="font-bold tabular-nums">{pickerYear}</span>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="rounded-full"
                      aria-label={t("reports.nextYear")}
                      disabled={pickerYear >= period.maxYear}
                      onClick={() => setPickerYear((y) => y + 1)}
                    >
                      <ChevronRight />
                    </Button>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {monthShort.map((name, i) => {
                      const target = { year: pickerYear, month: i + 1 };
                      const selected = pickerYear === year && i + 1 === month;
                      return (
                        <button
                          key={name}
                          type="button"
                          aria-label={`${monthFull[i]} ${pickerYear}`}
                          aria-current={selected ? "date" : undefined}
                          onClick={() => {
                            period.goTo(target);
                            setPickerOpen(false);
                          }}
                          className={cn(
                            "pressable h-10 rounded-[0.625rem] text-sm font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-35",
                            selected ? "bg-primary text-primary-foreground" : "bg-surface-2 hover:bg-accent"
                          )}
                        >
                          {name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-1.5">
                  {years.map((y) => (
                    <button
                      key={y}
                      type="button"
                      aria-current={y === year ? "date" : undefined}
                      onClick={() => {
                        period.goToYear(y);
                        setPickerOpen(false);
                      }}
                      className={cn(
                        "pressable h-10 rounded-[0.625rem] text-sm font-semibold tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        y === year ? "bg-primary text-primary-foreground" : "bg-surface-2 hover:bg-accent"
                      )}
                    >
                      {y}
                    </button>
                  ))}
                </div>
              )}
            </PopoverContent>
          </Popover>

          <Button
            variant="outline"
            size="icon"
            className="size-11 shrink-0 rounded-full"
            aria-label={isMonth ? t("reports.nextMonth") : t("reports.nextYear")}
            disabled={!period.canNext}
            onClick={period.next}
          >
            <ChevronRight className="size-5" />
          </Button>
        </div>

        <Button
          variant="outline"
          size="sm"
          className="order-2 ml-auto h-9 rounded-full px-3.5 font-semibold text-primary md:order-3"
          disabled={period.atToday}
          onClick={period.goToday}
        >
          {t("reports.today")}
        </Button>
      </div>

      {isMonth && (
        <div
          ref={stripRef}
          className="scroll-x-hidden -mx-1 flex gap-1.5 px-1 md:mx-0 md:grid md:grid-cols-12 md:px-0"
        >
          {months.map((m, i) => {
            const net = nets[i];
            const selected = m.month === month;
            const empty = m.income === 0 && m.expense === 0;
            const barHeight = 3 + (Math.abs(net) / maxAbs) * 21;
            return (
              <button
                key={m.month}
                type="button"
                aria-current={selected ? "date" : undefined}
                aria-label={t("reports.monthChipAria", {
                  month: monthFull[i],
                  year,
                  amount: formatCents(net, currency),
                })}
                onClick={() => period.goTo({ year, month: m.month })}
                className={cn(
                  "pressable flex h-16 w-[3.375rem] shrink-0 flex-col items-center justify-end gap-1.5 rounded-lg pb-2 outline-none focus-visible:ring-2 focus-visible:ring-ring md:w-auto",
                  selected
                    ? "bg-primary text-primary-foreground"
                    : "bg-surface-2 hover:bg-accent"
                )}
              >
                <span className="flex h-6 items-end" aria-hidden="true">
                  <span
                    className={cn(
                      "block w-3.5 rounded-[4px] transition-[height] duration-500",
                      empty
                        ? "bg-border"
                        : selected
                          ? "bg-primary-foreground/80"
                          : net < 0
                            ? "bg-danger"
                            : "bg-success"
                    )}
                    style={{ height: barHeight }}
                  />
                </span>
                <span className="text-xs font-semibold">{monthShort[i]}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

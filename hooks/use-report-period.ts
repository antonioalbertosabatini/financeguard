"use client";

import { useCallback, useMemo } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { compareMonths, nextMonth, previousMonth, type YearMonth } from "@/lib/utils/report";
import { currentMonth, currentYear } from "@/lib/utils/dates";
import { useYear } from "@/providers/year-provider";

export type ReportView = "month" | "year";

/**
 * Period shown by the reports page, kept in the URL
 * (`?year=2026&month=12&view=year`) so Back returns to the same period.
 * Month navigation crosses year boundaries and moves the global year with it,
 * within the available years (future months included: reports count
 * future-dated entries).
 */
export function useReportPeriod() {
  const { year, availableYears } = useYear();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const today = useMemo<YearMonth>(() => ({ year: currentYear(), month: currentMonth() }), []);
  const minYear = Math.min(today.year, year, ...availableYears);
  const maxYear = Math.max(today.year, year, ...availableYears);

  const view: ReportView = searchParams.get("view") === "year" ? "year" : "month";

  const month = useMemo(() => {
    const raw = parseInt(searchParams.get("month") ?? "", 10);
    if (raw >= 1 && raw <= 12) return raw;
    return year === today.year ? today.month : year < today.year ? 12 : 1;
  }, [searchParams, year, today]);

  const navigate = useCallback(
    (next: { year?: number; month?: number; view?: ReportView }) => {
      const params = new URLSearchParams(searchParams.toString());
      params.set("year", String(next.year ?? year));
      params.set("month", String(next.month ?? month));
      const nextView = next.view ?? view;
      if (nextView === "year") params.set("view", "year");
      else params.delete("view");
      router.replace(`${pathname}?${params.toString()}`, { scroll: false });
    },
    [searchParams, year, month, view, pathname, router]
  );

  const current: YearMonth = { year, month };
  const first: YearMonth = { year: minYear, month: 1 };
  const last: YearMonth = { year: maxYear, month: 12 };
  const canPrev = view === "month" ? compareMonths(current, first) > 0 : year > minYear;
  const canNext = view === "month" ? compareMonths(current, last) < 0 : year < maxYear;
  const atToday =
    view === "month" ? compareMonths(current, today) === 0 : year === today.year;

  const goTo = useCallback(
    (target: YearMonth) => {
      if (target.year < minYear || target.year > maxYear) return;
      navigate({ ...target, view: "month" });
    },
    [navigate, minYear, maxYear]
  );

  const goToYear = useCallback(
    (target: number) => navigate({ year: Math.min(Math.max(target, minYear), maxYear) }),
    [navigate, minYear, maxYear]
  );

  const prev = useCallback(() => {
    if (!canPrev) return;
    if (view === "month") navigate(previousMonth({ year, month }));
    else goToYear(year - 1);
  }, [canPrev, view, navigate, goToYear, year, month]);

  const next = useCallback(() => {
    if (!canNext) return;
    if (view === "month") navigate(nextMonth({ year, month }));
    else goToYear(year + 1);
  }, [canNext, view, navigate, goToYear, year, month]);

  return {
    view,
    year,
    month,
    today,
    minYear,
    maxYear,
    canPrev,
    canNext,
    atToday,
    prev,
    next,
    goTo,
    goToYear,
    goToday: useCallback(() => navigate({ ...today }), [navigate, today]),
    setView: useCallback((v: ReportView) => navigate({ view: v }), [navigate]),
  };
}

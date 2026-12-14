"use client";

import { ReportsView } from "@/components/reports/reports-view";
import { ErrorState } from "@/components/common/error-state";
import { PageSkeleton } from "@/components/common/page-skeleton";
import { useReportPeriod } from "@/hooks/use-report-period";
import { getAnnualReport, getMonthlyReport } from "@/lib/actions/transactions";
import { useAsyncData } from "@/lib/storage/use-async-data";

export default function ReportsPage() {
  const period = useReportPeriod();
  const { year, month } = period;

  // The annual report also feeds the month strip, so it only reloads with the year.
  const annual = useAsyncData(() => getAnnualReport(year), [year]);
  const monthly = useAsyncData(() => getMonthlyReport(year, month), [year, month]);

  const failed = (!annual.data && annual.failed) || (!monthly.data && monthly.failed);
  if (failed) {
    const source = annual.failed ? annual : monthly;
    return <ErrorState message={source.error} onRetry={source.reload} />;
  }
  if (!annual.data || !monthly.data) return <PageSkeleton variant="dashboard" />;

  return <ReportsView period={period} annual={annual.data} monthly={monthly.data} />;
}

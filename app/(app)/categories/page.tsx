"use client";

import { CategoriesView } from "@/components/categories/categories-view";
import { ErrorState } from "@/components/common/error-state";
import { PageSkeleton } from "@/components/common/page-skeleton";
import { getCategoriesWithStats } from "@/lib/actions/categories";
import { useAsyncData } from "@/lib/storage/use-async-data";
import { useYear } from "@/providers/year-provider";

export default function CategoriesPage() {
  const { year } = useYear();
  const { data, failed, error, reload } = useAsyncData(() => getCategoriesWithStats(year), [year]);
  if (!data && failed) return <ErrorState message={error} onRetry={reload} />;
  if (!data) return <PageSkeleton variant="list" />;
  return <CategoriesView data={data} />;
}

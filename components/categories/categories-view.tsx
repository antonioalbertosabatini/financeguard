"use client";

import { useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Plus, Search, Shapes } from "lucide-react";
import { CategoryRow } from "@/components/categories/category-row";
import { CategorySheet } from "@/components/categories/category-sheet";
import { DeleteCategoryDialog } from "@/components/categories/delete-category-dialog";
import { EmptyState } from "@/components/common/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { useFormatCents } from "@/hooks/use-format-cents";
import { deleteCategory, type getCategoriesWithStats } from "@/lib/actions/categories";
import { CATEGORY_TYPES } from "@/lib/constants";
import { mapLocale } from "@/lib/i18n/config";
import { formatErrorMessage } from "@/lib/i18n/translate";
import type { Category } from "@/lib/schemas/category";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { useConfirm } from "@/providers/confirm-provider";
import { useI18n } from "@/providers/i18n-provider";

type CategoryType = (typeof CATEGORY_TYPES)[number];
type CategoriesData = Awaited<ReturnType<typeof getCategoriesWithStats>>;

const EMPTY_STATS = { amount: 0, count: 0, totalCount: 0 };

export function CategoriesView({ data }: { data: CategoriesData }) {
  const { t, language } = useI18n();
  const confirm = useConfirm();
  const formatCents = useFormatCents();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { year, categories, stats, currency } = data;

  // The tab lives in the URL so Back from the transactions returns to it.
  const type: CategoryType = searchParams.get("type") === "income" ? "income" : "expense";
  const setType = (next: CategoryType) => {
    const params = new URLSearchParams(searchParams.toString());
    if (next === "income") params.set("type", "income");
    else params.delete("type");
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  };

  const [query, setQuery] = useState("");
  const [sheet, setSheet] = useState<{ open: boolean; category: Category | null; key: number }>({
    open: false,
    category: null,
    key: 0,
  });
  const [deleting, setDeleting] = useState<Category | null>(null);

  const collator = useMemo(
    () => new Intl.Collator(mapLocale(language), { sensitivity: "base" }),
    [language]
  );
  const counts = useMemo(
    () => ({
      expense: categories.filter((c) => c.type === "expense").length,
      income: categories.filter((c) => c.type === "income").length,
    }),
    [categories]
  );
  const ofType = useMemo(
    () => categories.filter((c) => c.type === type).sort((a, b) => collator.compare(a.name, b.name)),
    [categories, type, collator]
  );
  const total = ofType.reduce((sum, c) => sum + (stats[c.id]?.amount ?? 0), 0);
  const needle = query.trim().toLocaleLowerCase();
  const visible = needle ? ofType.filter((c) => c.name.toLocaleLowerCase().includes(needle)) : ofType;

  const openSheet = (category: Category | null) =>
    setSheet((s) => ({ open: true, category, key: s.key + 1 }));

  async function handleDelete(category: Category) {
    if ((stats[category.id]?.totalCount ?? 0) > 0) {
      setDeleting(category);
      return;
    }
    const ok = await confirm({
      title: t("categories.deleteTitle", { name: category.name }),
      description: t("categories.deleteUnused"),
      confirmLabel: t("common.delete"),
    });
    if (!ok) return;
    try {
      await deleteCategory(category.id);
      toast.success(t("categories.deleted"));
      setSheet((s) => ({ ...s, open: false }));
    } catch (err) {
      toast.error(formatErrorMessage(language, err));
    }
  }

  const countLabel =
    ofType.length === 1
      ? t("categories.countSingular")
      : t("categories.countPlural", { count: ofType.length });

  return (
    <div className="space-y-4 sm:space-y-5">
      <PageHeader
        title={t("categories.title")}
        description={t("categories.description", { year })}
        actions={
          <Button onClick={() => openSheet(null)}>
            <Plus className="size-4" />
            <span className="sm:hidden">{t("categories.newShort")}</span>
            <span className="hidden sm:inline">{t("categories.new")}</span>
          </Button>
        }
      />

      {categories.length === 0 ? (
        <EmptyState
          icon={Shapes}
          title={t("categories.empty")}
          action={
            <Button onClick={() => openSheet(null)}>
              <Plus className="size-4" />
              {t("categories.new")}
            </Button>
          }
        />
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2.5">
            <div
              role="group"
              aria-label={t("categories.typeGroup")}
              className="flex basis-full rounded-xl bg-surface-2 p-[3px] sm:basis-auto"
            >
              {(["expense", "income"] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={type === value}
                  onClick={() => setType(value)}
                  className={cn(
                    "pressable flex h-10 min-w-28 flex-1 items-center justify-center gap-2 rounded-[0.625rem] px-4 text-sm font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    type === value
                      ? "bg-card text-foreground shadow-soft"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {value === "expense" ? t("categories.expenseTab") : t("categories.incomeTab")}
                  <span className="min-w-5.5 rounded-full bg-surface-2 px-1.5 text-xs leading-5 text-muted-foreground tabular-nums">
                    {counts[value]}
                  </span>
                </button>
              ))}
            </div>
            <label className="flex h-11.5 min-w-0 flex-[1_1_14rem] items-center gap-2 rounded-xl border border-border bg-card px-3 focus-within:ring-2 focus-within:ring-ring">
              <Search className="size-4.5 shrink-0 text-muted-foreground" aria-hidden="true" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t("categories.search")}
                aria-label={t("categories.search")}
                className="h-10 min-w-0 flex-1 bg-transparent text-[0.9375rem] outline-none placeholder:text-muted-foreground"
              />
            </label>
          </div>

          <p className="text-[0.8125rem] text-muted-foreground tabular-nums">
            {t(type === "expense" ? "categories.summaryExpense" : "categories.summaryIncome", {
              count: countLabel,
              amount: formatCents(total, currency),
              year,
            })}
          </p>

          <section className="rounded-xl border border-border bg-card p-1.5 shadow-soft">
            {visible.length > 0 ? (
              <ul>
                {visible.map((category) => (
                  <CategoryRow
                    key={category.id}
                    category={category}
                    stats={stats[category.id] ?? EMPTY_STATS}
                    total={total}
                    year={year}
                    currency={currency}
                    onEdit={openSheet}
                    onDelete={handleDelete}
                  />
                ))}
              </ul>
            ) : (
              <p className="px-4 py-7 text-center text-sm text-muted-foreground">
                {needle
                  ? t("categories.noResults", { query: query.trim() })
                  : t(type === "expense" ? "categories.emptyExpense" : "categories.emptyIncome")}
              </p>
            )}
          </section>
          {visible.length > 0 && (
            <p className="text-center text-xs text-muted-foreground">
              {t("categories.footerHint", { year })}
            </p>
          )}
        </>
      )}

      <CategorySheet
        key={sheet.key}
        open={sheet.open}
        onOpenChange={(open) => setSheet((s) => ({ ...s, open }))}
        category={sheet.category}
        defaultType={type}
        onSaved={(saved) => saved.type !== type && setType(saved.type)}
        onDelete={handleDelete}
      />

      <DeleteCategoryDialog
        category={deleting}
        stats={deleting ? stats[deleting.id] : undefined}
        targets={
          deleting
            ? categories
                .filter((c) => c.type === deleting.type && c.id !== deleting.id)
                .sort((a, b) => collator.compare(a.name, b.name))
            : []
        }
        year={year}
        onClose={() => setDeleting(null)}
        onDeleted={() => setSheet((s) => ({ ...s, open: false }))}
      />
    </div>
  );
}

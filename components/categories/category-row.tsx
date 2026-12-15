"use client";

import Link from "next/link";
import { MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import { Amount } from "@/components/common/amount";
import { CategoryBadgeIcon } from "@/components/common/category-badge-icon";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { CategoryStats } from "@/lib/actions/categories";
import type { Category } from "@/lib/schemas/category";
import { useI18n } from "@/providers/i18n-provider";

interface CategoryRowProps {
  category: Category;
  stats: CategoryStats;
  /** Total of the same type in the year, for the share bar. */
  total: number;
  year: number;
  currency: string;
  onEdit: (category: Category) => void;
  onDelete: (category: Category) => void;
}

/** One category: what it weighs in the year; tapping it opens its transactions. */
export function CategoryRow({ category, stats, total, year, currency, onEdit, onDelete }: CategoryRowProps) {
  const { t } = useI18n();
  const used = stats.count > 0;
  const share = total > 0 ? stats.amount / total : 0;
  const href = `/transactions?${new URLSearchParams({ year: String(year), category: category.id })}`;

  return (
    <li className="flex items-center gap-1 border-t border-border first:border-t-0">
      <Link
        href={href}
        title={t("categories.openTransactions", { name: category.name, year })}
        className="pressable flex min-w-0 flex-1 items-center gap-3 rounded-lg px-2.5 py-3 outline-none hover:bg-surface-2 focus-visible:ring-2 focus-visible:ring-ring"
      >
        <CategoryBadgeIcon
          icon={category.icon}
          color={category.color}
          className="size-[2.625rem] rounded-[0.8rem]"
          iconClassName="size-5"
        />
        <span className="flex min-w-0 flex-1 flex-col gap-1.5">
          <span className="flex items-baseline justify-between gap-3 text-[0.9375rem] font-semibold">
            <span className="truncate">{category.name}</span>
            {used ? (
              <Amount cents={stats.amount} currency={currency} className="shrink-0" />
            ) : (
              <span className="shrink-0 text-muted-foreground">—</span>
            )}
          </span>
          <span className="h-[5px] overflow-hidden rounded-full bg-surface-2" aria-hidden="true">
            <span
              className="block h-full rounded-full"
              style={{
                width: share > 0 ? `${Math.max(share * 100, 1.5)}%` : 0,
                backgroundColor: category.color,
              }}
            />
          </span>
          <span className="flex justify-between gap-3 text-xs text-muted-foreground tabular-nums">
            <span className="truncate">
              {!used
                ? t("categories.noMovements", { year })
                : stats.count === 1
                  ? t("categories.movementsSingular")
                  : t("categories.movementsPlural", { count: stats.count })}
            </span>
            {share > 0 && <span>{Math.round(share * 100)}%</span>}
          </span>
        </span>
      </Link>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            aria-label={t("categories.actions", { name: category.name })}
            className="h-11 w-10 shrink-0 text-muted-foreground"
          >
            <MoreHorizontal />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-44">
          <DropdownMenuItem onSelect={() => onEdit(category)}>
            <Pencil />
            {t("common.edit")}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onSelect={() => onDelete(category)}>
            <Trash2 />
            {t("common.delete")}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </li>
  );
}

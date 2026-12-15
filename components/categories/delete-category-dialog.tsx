"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";
import { CategoryBadgeIcon } from "@/components/common/category-badge-icon";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { deleteCategory, type CategoryStats } from "@/lib/actions/categories";
import { formatErrorMessage } from "@/lib/i18n/translate";
import type { Category } from "@/lib/schemas/category";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { useI18n } from "@/providers/i18n-provider";

interface DeleteCategoryDialogProps {
  /** Category in use to delete; null closes the dialog. */
  category: Category | null;
  stats: CategoryStats | undefined;
  /** Categories of the same type that can take over its entries. */
  targets: Category[];
  year: number;
  onClose: () => void;
  onDeleted?: () => void;
}

/**
 * Deleting a category that is still used: its entries (every year) and budget
 * move to another category of the same type, then it is deleted.
 */
export function DeleteCategoryDialog({
  category,
  stats,
  targets,
  year,
  onClose,
  onDeleted,
}: DeleteCategoryDialogProps) {
  const { t, language } = useI18n();
  const [targetId, setTargetId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const close = () => {
    setTargetId(null);
    onClose();
  };

  async function confirm() {
    if (!category || !targetId) return;
    const target = targets.find((c) => c.id === targetId);
    setBusy(true);
    try {
      const result = await deleteCategory(category.id, { moveTo: targetId });
      const names = { name: category.name, target: target?.name ?? "" };
      toast.success(t("categories.movedToast", names));
      if (result.budgetsRemoved > 0) toast.info(t("categories.budgetRemovedToast", names));
      onDeleted?.();
      close();
    } catch (err) {
      toast.error(formatErrorMessage(language, err));
    } finally {
      setBusy(false);
    }
  }

  const total = stats?.totalCount ?? 0;

  return (
    <Dialog open={category !== null} onOpenChange={(open) => !open && close()}>
      <DialogContent className="sm:max-w-md" role="alertdialog">
        <DialogHeader>
          <span className="mb-1 flex size-11 items-center justify-center rounded-xl bg-danger-soft text-danger">
            <Trash2 className="size-5" aria-hidden="true" />
          </span>
          <DialogTitle>{t("categories.deleteTitle", { name: category?.name ?? "" })}</DialogTitle>
          <DialogDescription>
            {total === 1
              ? t("categories.deleteUsedOne", { name: category?.name ?? "" })
              : t("categories.deleteUsed", {
                  name: category?.name ?? "",
                  count: total,
                  yearCount: stats?.count ?? 0,
                  year,
                })}{" "}
            {t("categories.deleteBudgetHint")}
          </DialogDescription>
        </DialogHeader>

        {targets.length === 0 ? (
          <p className="rounded-xl bg-surface-2 p-3 text-sm text-muted-foreground">
            {t("categories.deleteNoTarget")}
          </p>
        ) : (
          <div className="space-y-2">
            <p id="move-target-label" className="text-[0.8125rem] font-semibold">
              {t("categories.moveTo")}
            </p>
            <div
              role="radiogroup"
              aria-labelledby="move-target-label"
              className="-mx-1 max-h-60 space-y-1 overflow-y-auto px-1 py-0.5"
            >
              {targets.map((target) => {
                const checked = targetId === target.id;
                return (
                  <button
                    key={target.id}
                    type="button"
                    role="radio"
                    aria-checked={checked}
                    onClick={() => setTargetId(target.id)}
                    className={cn(
                      "pressable flex min-h-11 w-full items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-left text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      checked ? "bg-primary/10 ring-[1.5px] ring-primary ring-inset" : "hover:bg-surface-2"
                    )}
                  >
                    <CategoryBadgeIcon
                      icon={target.icon}
                      color={target.color}
                      className="size-8 rounded-[0.6rem]"
                      iconClassName="size-4"
                    />
                    <span className="min-w-0 flex-1 truncate">{target.name}</span>
                    <span
                      aria-hidden="true"
                      className={cn(
                        "size-5 shrink-0 rounded-full border-2",
                        checked ? "border-[6px] border-primary" : "border-border"
                      )}
                    />
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <DialogFooter>
          <Button variant="secondary" onClick={close}>
            {t("common.cancel")}
          </Button>
          <Button variant="danger" onClick={confirm} disabled={!targetId || busy}>
            {t("categories.moveAndDelete")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

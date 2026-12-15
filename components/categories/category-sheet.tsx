"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { CategoryIcon } from "@/components/categories/category-icon";
import { CategoryBadgeIcon } from "@/components/common/category-badge-icon";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { createCategory, updateCategory } from "@/lib/actions/categories";
import { CATEGORY_TYPES } from "@/lib/constants";
import { CATEGORY_COLORS, CATEGORY_ICON_NAMES } from "@/lib/constants/category-icons";
import { formatErrorMessage } from "@/lib/i18n/translate";
import type { Category } from "@/lib/schemas/category";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { useI18n } from "@/providers/i18n-provider";

type CategoryType = (typeof CATEGORY_TYPES)[number];

interface CategorySheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The category being edited, or null to create one. */
  category: Category | null;
  /** Type preselected for a new category (the tab on screen). */
  defaultType: CategoryType;
  onSaved?: (category: Category) => void;
  onDelete?: (category: Category) => void;
}

const DEFAULT_COLOR = CATEGORY_COLORS[6].hex;

/**
 * Create or edit a category: live preview, name, type, a ready-made palette
 * (plus a free colour) and the icon grid. Remount it (key) to reset the form.
 */
export function CategorySheet({
  open,
  onOpenChange,
  category,
  defaultType,
  onSaved,
  onDelete,
}: CategorySheetProps) {
  const { t, language } = useI18n();
  const [name, setName] = useState(category?.name ?? "");
  const [type, setType] = useState<CategoryType>(category?.type ?? defaultType);
  const [color, setColor] = useState((category?.color ?? DEFAULT_COLOR).toUpperCase());
  const [icon, setIcon] = useState<string>(category?.icon ?? CATEGORY_ICON_NAMES[0]);
  const [saving, setSaving] = useState(false);

  const customColor = !CATEGORY_COLORS.some((c) => c.hex === color);
  const trimmed = name.trim();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!trimmed) return;
    setSaving(true);
    const data = { name: trimmed, type, color, icon };
    try {
      const saved = category
        ? await updateCategory(category.id, data)
        : await createCategory(data);
      toast.success(t(category ? "categories.updated" : "categories.created"));
      onSaved?.(saved);
      onOpenChange(false);
    } catch (err) {
      toast.error(formatErrorMessage(language, err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="sm:max-w-md">
        <SheetHeader>
          <SheetTitle>{category ? t("categories.edit") : t("categories.new")}</SheetTitle>
        </SheetHeader>
        <form onSubmit={handleSubmit} className="-mx-1 space-y-5 overflow-y-auto px-1 pb-1">
          <div className="flex items-center gap-3.5 rounded-2xl bg-surface-2 p-3.5" aria-live="polite">
            <CategoryBadgeIcon icon={icon} color={color} className="size-13 rounded-2xl" iconClassName="size-6" />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-muted-foreground">{t("categories.preview")}</p>
              <p className={cn("truncate text-[1.0625rem] font-bold", !trimmed && "text-muted-foreground")}>
                {trimmed || t("categories.previewName")}
              </p>
              <p className="text-[0.8125rem] text-muted-foreground">
                {type === "expense" ? t("categories.expenseCategory") : t("categories.incomeCategory")}
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="cat-name">{t("common.name")}</Label>
            <Input
              id="cat-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t("categories.namePlaceholder")}
              required
            />
          </div>

          <div className="space-y-2">
            <Label id="cat-type-label">{t("common.type")}</Label>
            <div role="group" aria-labelledby="cat-type-label" className="flex rounded-xl bg-surface-2 p-[3px]">
              {(["expense", "income"] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={type === value}
                  onClick={() => setType(value)}
                  className={cn(
                    "pressable h-9 flex-1 rounded-[0.625rem] text-sm font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    type === value
                      ? "bg-card text-foreground shadow-soft"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {value === "expense" ? t("categories.typeExpense") : t("categories.typeIncome")}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2.5">
            <Label id="cat-color-label">{t("categories.color")}</Label>
            <div role="group" aria-labelledby="cat-color-label" className="flex flex-wrap gap-2.5">
              {CATEGORY_COLORS.map((swatch) => {
                const selected = swatch.hex === color;
                return (
                  <button
                    key={swatch.key}
                    type="button"
                    aria-label={t(`categories.colors.${swatch.key}`)}
                    aria-pressed={selected}
                    onClick={() => setColor(swatch.hex)}
                    className="pressable size-9 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                    style={{
                      backgroundColor: swatch.hex,
                      boxShadow: selected ? `0 0 0 2px var(--popover), 0 0 0 4px ${swatch.hex}` : undefined,
                    }}
                  />
                );
              })}
              <label
                title={t("categories.customColor")}
                className="pressable relative flex size-9 cursor-pointer items-center justify-center rounded-full border-2 border-dashed border-border text-muted-foreground focus-within:ring-2 focus-within:ring-ring"
                style={{
                  backgroundColor: customColor ? color : undefined,
                  borderStyle: customColor ? "solid" : undefined,
                  boxShadow: customColor ? `0 0 0 2px var(--popover), 0 0 0 4px ${color}` : undefined,
                }}
              >
                {!customColor && <Plus className="size-4" aria-hidden="true" />}
                <input
                  type="color"
                  aria-label={t("categories.customColor")}
                  value={color.toLowerCase()}
                  onChange={(e) => setColor(e.target.value.toUpperCase())}
                  className="absolute inset-0 cursor-pointer opacity-0"
                />
              </label>
            </div>
          </div>

          <div className="space-y-2.5">
            <Label id="cat-icon-label">{t("common.icon")}</Label>
            <div
              role="group"
              aria-labelledby="cat-icon-label"
              className="grid grid-cols-[repeat(auto-fill,minmax(2.75rem,1fr))] gap-1.5"
            >
              {CATEGORY_ICON_NAMES.map((option) => {
                const selected = icon === option;
                return (
                  <button
                    key={option}
                    type="button"
                    title={option}
                    aria-label={option}
                    aria-pressed={selected}
                    onClick={() => setIcon(option)}
                    className={cn(
                      "pressable flex h-11 items-center justify-center rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      !selected && "bg-surface-2 hover:bg-muted"
                    )}
                    style={
                      selected
                        ? {
                            backgroundColor: `color-mix(in oklch, ${color} 15%, transparent)`,
                            boxShadow: `inset 0 0 0 2px ${color}`,
                          }
                        : undefined
                    }
                  >
                    <CategoryIcon
                      name={option}
                      color={selected ? color : "var(--muted-foreground)"}
                      className="size-5"
                    />
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center gap-2 pt-1">
            {category && onDelete && (
              <Button
                type="button"
                variant="ghost"
                className="px-2 text-danger hover:bg-danger-soft hover:text-danger"
                onClick={() => onDelete(category)}
              >
                {t("common.delete")}
              </Button>
            )}
            <span className="flex-1" />
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" disabled={!trimmed || saving}>
              {t("common.save")}
            </Button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  );
}

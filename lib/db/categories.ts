import { commit, getDataset, getDeviceId } from "@/lib/storage/data-store";
import { AppError } from "@/lib/i18n/app-error";
import { mapLocale } from "@/lib/i18n/config";
import { getCurrentLanguage } from "@/lib/i18n/runtime";
import {
  trackBudgetUpsert,
  trackCategoryUpsert,
  trackDelete,
  trackTransactionUpsert,
} from "@/lib/sync/sync-metadata";
import { planCategoryMove } from "@/lib/utils/category-move";
import {
  categorySchema,
  type Category,
  type CategoryInput,
} from "@/lib/schemas/category";
import { generateId } from "@/lib/db/index";

export async function getCategories(): Promise<Category[]> {
  return [...getDataset().categories].sort((a, b) =>
    a.name.localeCompare(b.name, mapLocale(getCurrentLanguage()), {
      sensitivity: "base",
    })
  );
}

export async function createCategory(input: CategoryInput): Promise<Category> {
  const category: Category = categorySchema.parse({
    ...input,
    id: generateId("cat"),
  });
  const dataset = getDataset();
  dataset.categories.push(category);
  trackCategoryUpsert(dataset, category, getDeviceId());
  commit();
  return category;
}

export async function updateCategory(
  id: string,
  input: CategoryInput
): Promise<Category> {
  const categories = getDataset().categories;
  const index = categories.findIndex((c) => c.id === id);
  if (index === -1) throw new AppError("errors.categoryNotFound");
  const previous = categories[index];
  const updated = categorySchema.parse({ ...input, id });
  categories[index] = updated;
  trackCategoryUpsert(getDataset(), updated, getDeviceId(), previous);
  commit();
  return updated;
}

export async function deleteCategory(id: string): Promise<void> {
  const dataset = getDataset();
  dataset.categories = dataset.categories.filter((c) => c.id !== id);
  trackDelete(dataset, "category", id, getDeviceId());
  commit();
}

/**
 * Moves every transaction (all years, recurring rules included) and budget of
 * `fromId` to `toId`, then deletes `fromId`. A budget the target already has
 * (same tag) wins: the old one is dropped.
 */
export async function moveCategoryAndDelete(
  fromId: string,
  toId: string
): Promise<{ moved: number; budgetsMoved: number; budgetsRemoved: number }> {
  const dataset = getDataset();
  const deviceId = getDeviceId();
  const plan = planCategoryMove(dataset.transactionsByYear, dataset.budgets, fromId, toId);

  const updatedById = new Map(plan.transactions.map((t) => [t.previous.id, t.updated]));
  for (const { previous, updated } of plan.transactions) {
    trackTransactionUpsert(dataset, updated, deviceId, previous);
  }
  for (const year of new Set(plan.transactions.map((t) => String(t.year)))) {
    dataset.transactionsByYear[year] = dataset.transactionsByYear[year].map(
      (tx) => updatedById.get(tx.id) ?? tx
    );
  }

  const movedBudgets = new Map(plan.budgetsMoved.map((b) => [b.previous.id, b.updated]));
  const removedBudgets = new Set(plan.budgetsRemoved.map((b) => b.id));
  for (const { previous, updated } of plan.budgetsMoved) {
    trackBudgetUpsert(dataset, updated, deviceId, previous);
  }
  for (const id of removedBudgets) trackDelete(dataset, "budget", id, deviceId);
  dataset.budgets = dataset.budgets
    .filter((b) => !removedBudgets.has(b.id))
    .map((b) => movedBudgets.get(b.id) ?? b);

  dataset.categories = dataset.categories.filter((c) => c.id !== fromId);
  trackDelete(dataset, "category", fromId, deviceId);
  commit();

  return {
    moved: plan.transactions.length,
    budgetsMoved: plan.budgetsMoved.length,
    budgetsRemoved: plan.budgetsRemoved.length,
  };
}

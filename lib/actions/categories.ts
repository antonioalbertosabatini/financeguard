import {
  createCategory as dbCreateCategory,
  deleteCategory as dbDeleteCategory,
  getCategories as dbGetCategories,
  moveCategoryAndDelete,
  updateCategory as dbUpdateCategory,
} from "@/lib/db/categories";
import { getSettings } from "@/lib/db/settings";
import { getAllTransactions, getTransactionsForYear } from "@/lib/db/transactions";
import { AppError } from "@/lib/i18n/app-error";
import {
  categoryInputSchema,
  type CategoryInput,
} from "@/lib/schemas/category";
import { expandRecurrences } from "@/lib/utils/recurrence";

export async function getCategories() {
  return dbGetCategories();
}

export interface CategoryStats {
  /** Cents of the year: expenses for an expense category, income for an income one. */
  amount: number;
  /** Entries of the year (each occurrence of a recurring rule counts). */
  count: number;
  /** Stored entries of every year (a recurring rule counts once): what a delete moves. */
  totalCount: number;
}

/**
 * Categories with what they weigh in `year`. Like the reports, future-dated
 * entries and recurring occurrences of the year are included.
 */
export async function getCategoriesWithStats(year: number) {
  const [categories, raw, all, settings] = await Promise.all([
    dbGetCategories(),
    getTransactionsForYear(year),
    getAllTransactions(),
    getSettings(),
  ]);
  const typeOf = new Map(categories.map((c) => [c.id, c.type]));
  const stats: Record<string, CategoryStats> = Object.fromEntries(
    categories.map((c) => [c.id, { amount: 0, count: 0, totalCount: 0 }])
  );
  for (const tx of expandRecurrences(raw, year)) {
    const entry = tx.categoryId ? stats[tx.categoryId] : undefined;
    if (!entry) continue;
    entry.count += 1;
    if (tx.type === typeOf.get(tx.categoryId!)) entry.amount += tx.amount;
  }
  for (const tx of all) {
    const entry = tx.categoryId ? stats[tx.categoryId] : undefined;
    if (entry) entry.totalCount += 1;
  }
  return { year, categories, stats, currency: settings.defaultCurrency };
}

export async function createCategory(data: CategoryInput) {
  const parsed = categoryInputSchema.parse(data);
  return dbCreateCategory(parsed);
}

export async function updateCategory(id: string, data: CategoryInput) {
  const parsed = categoryInputSchema.parse(data);
  return dbUpdateCategory(id, parsed);
}

/**
 * Deletes a category. One still in use needs `moveTo`, a category of the same
 * type that takes over its transactions and budgets.
 */
export async function deleteCategory(id: string, options: { moveTo?: string } = {}) {
  const categories = await dbGetCategories();
  const category = categories.find((c) => c.id === id);
  if (!category) throw new AppError("errors.categoryNotFound");

  if (options.moveTo) {
    const target = categories.find((c) => c.id === options.moveTo);
    if (!target || target.id === id || target.type !== category.type) {
      throw new AppError("errors.categoryMoveTarget");
    }
    return moveCategoryAndDelete(id, target.id);
  }

  const transactions = await getAllTransactions();
  if (transactions.some((t) => t.categoryId === id)) {
    throw new AppError("errors.deleteCategoryInUse");
  }
  await dbDeleteCategory(id);
  return { moved: 0, budgetsMoved: 0, budgetsRemoved: 0 };
}

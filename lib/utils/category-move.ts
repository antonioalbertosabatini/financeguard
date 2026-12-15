import { normalizeBudgetTag, type Budget } from "@/lib/schemas/budget";
import type { Transaction } from "@/lib/schemas/transaction";

export interface CategoryMovePlan {
  /** Transactions (recurring rules included) that switch to the target category. */
  transactions: { year: number; previous: Transaction; updated: Transaction }[];
  /** Budgets of the deleted category taken over by the target. */
  budgetsMoved: { previous: Budget; updated: Budget }[];
  /** Budgets dropped because the target already has one with the same tag. */
  budgetsRemoved: Budget[];
}

const budgetKey = (categoryId: string | undefined, tag: string | undefined) =>
  `${categoryId ?? ""}::${normalizeBudgetTag(tag) ?? ""}`;

/**
 * What moving every use of `fromId` to `toId` changes, before the category is
 * deleted: transactions of every year and the budgets tied to it.
 */
export function planCategoryMove(
  transactionsByYear: Record<string, Transaction[]>,
  budgets: Budget[],
  fromId: string,
  toId: string
): CategoryMovePlan {
  const transactions: CategoryMovePlan["transactions"] = [];
  for (const [yearKey, list] of Object.entries(transactionsByYear)) {
    const year = parseInt(yearKey, 10);
    if (Number.isNaN(year)) continue;
    for (const tx of list) {
      if (tx.categoryId !== fromId) continue;
      transactions.push({ year, previous: tx, updated: { ...tx, categoryId: toId } });
    }
  }

  const taken = new Set(
    budgets.filter((b) => b.categoryId === toId).map((b) => budgetKey(toId, b.tag))
  );
  const budgetsMoved: CategoryMovePlan["budgetsMoved"] = [];
  const budgetsRemoved: Budget[] = [];
  for (const budget of budgets) {
    if (budget.categoryId !== fromId) continue;
    const key = budgetKey(toId, budget.tag);
    if (taken.has(key)) {
      budgetsRemoved.push(budget);
    } else {
      taken.add(key);
      budgetsMoved.push({ previous: budget, updated: { ...budget, categoryId: toId } });
    }
  }

  return { transactions, budgetsMoved, budgetsRemoved };
}

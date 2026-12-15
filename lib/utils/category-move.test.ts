import { describe, expect, it } from "vitest";
import type { Budget } from "@/lib/schemas/budget";
import type { Transaction } from "@/lib/schemas/transaction";
import { planCategoryMove } from "@/lib/utils/category-move";

function tx(id: string, categoryId: string | null, overrides: Partial<Transaction> = {}): Transaction {
  return {
    id,
    date: "2026-03-15",
    amount: 5000,
    type: "expense",
    categoryId,
    accountId: "acc_1",
    notes: "",
    tags: [],
    isRecurring: false,
    ...overrides,
  } as Transaction;
}

function budget(id: string, categoryId: string | undefined, tag?: string): Budget {
  return { id, name: id, categoryId, tag, icon: "wallet", monthlyLimit: 10000 } as Budget;
}

describe("planCategoryMove", () => {
  it("moves transactions of every year, recurring rules included", () => {
    const plan = planCategoryMove(
      {
        "2025": [tx("a", "cat_old", { date: "2025-12-02" }), tx("b", "cat_other")],
        "2026": [
          tx("c", "cat_old", { isRecurring: true, recurrenceStart: "2026-01-02" }),
          tx("d", null),
        ],
      },
      [],
      "cat_old",
      "cat_new"
    );
    expect(plan.transactions.map((t) => [t.year, t.previous.id, t.updated.categoryId])).toEqual([
      [2025, "a", "cat_new"],
      [2026, "c", "cat_new"],
    ]);
    expect(plan.transactions[1].updated.isRecurring).toBe(true);
    expect(plan.transactions[0].previous.categoryId).toBe("cat_old");
  });

  it("hands budgets over to the target unless it already has the same one", () => {
    const plan = planCategoryMove(
      {},
      [
        budget("b_old", "cat_old"),
        budget("b_old_tag", "cat_old", "casa"),
        budget("b_new", "cat_new"),
        budget("b_tag_only", undefined, "casa"),
      ],
      "cat_old",
      "cat_new"
    );
    expect(plan.budgetsRemoved.map((b) => b.id)).toEqual(["b_old"]);
    expect(plan.budgetsMoved.map((m) => [m.updated.id, m.updated.categoryId, m.updated.tag])).toEqual([
      ["b_old_tag", "cat_new", "casa"],
    ]);
  });

  it("changes nothing when the category is unused", () => {
    const plan = planCategoryMove({ "2026": [tx("a", "cat_x")] }, [budget("b", "cat_x")], "cat_old", "cat_new");
    expect(plan).toEqual({ transactions: [], budgetsMoved: [], budgetsRemoved: [] });
  });
});

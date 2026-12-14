import { describe, expect, it } from "vitest";
import { ACCUMULATION_CATEGORY_ID } from "@/lib/constants";
import type { ExpandedTransaction } from "@/lib/schemas/transaction";
import {
  compareMonths,
  cumulativeExpensesByDay,
  nextMonth,
  percentChange,
  previousMonth,
  savingsRate,
  topExpenses,
} from "@/lib/utils/report";

function tx(overrides: Partial<ExpandedTransaction> = {}): ExpandedTransaction {
  const id = overrides.id ?? `tx_${Math.random().toString(36).slice(2)}`;
  return {
    id,
    date: "2026-03-15",
    amount: 5000,
    type: "expense",
    categoryId: "cat_1",
    accountId: "acc_1",
    notes: "",
    tags: [],
    isRecurring: false,
    occurrenceId: id,
    isOccurrence: false,
    sourceTransactionId: id,
    ...overrides,
  } as ExpandedTransaction;
}

describe("previousMonth / nextMonth", () => {
  it("crosses the year boundary", () => {
    expect(previousMonth({ year: 2026, month: 1 })).toEqual({ year: 2025, month: 12 });
    expect(nextMonth({ year: 2025, month: 12 })).toEqual({ year: 2026, month: 1 });
  });

  it("stays in the same year otherwise", () => {
    expect(previousMonth({ year: 2026, month: 7 })).toEqual({ year: 2026, month: 6 });
    expect(nextMonth({ year: 2026, month: 7 })).toEqual({ year: 2026, month: 8 });
  });

  it("orders months across years", () => {
    expect(compareMonths({ year: 2025, month: 12 }, { year: 2026, month: 1 })).toBeLessThan(0);
    expect(compareMonths({ year: 2026, month: 3 }, { year: 2026, month: 3 })).toBe(0);
  });
});

describe("cumulativeExpensesByDay", () => {
  const items = [
    tx({ date: "2026-02-01", amount: 1000 }),
    tx({ date: "2026-02-03", amount: 500 }),
    tx({ date: "2026-02-03", amount: 250 }),
    tx({ date: "2026-02-03", amount: 9999, type: "income" }),
    tx({ date: "2026-03-01", amount: 7777 }),
  ];

  it("returns one running total per day of the month", () => {
    const series = cumulativeExpensesByDay(items, 2026, 2);
    expect(series).toHaveLength(28);
    expect(series.slice(0, 4)).toEqual([1000, 1000, 1750, 1750]);
    expect(series[27]).toBe(1750);
  });

  it("stops at uptoDay for the month in progress", () => {
    expect(cumulativeExpensesByDay(items, 2026, 2, 2)).toEqual([1000, 1000]);
  });

  it("is all zeros for an empty month", () => {
    expect(cumulativeExpensesByDay([], 2024, 2)).toEqual(new Array(29).fill(0));
  });
});

describe("topExpenses", () => {
  it("keeps only expenses, largest first, ties by most recent", () => {
    const result = topExpenses(
      [
        tx({ id: "a", amount: 100, date: "2026-03-01" }),
        tx({ id: "b", amount: 900 }),
        tx({ id: "c", amount: 900, date: "2026-03-20" }),
        tx({ id: "d", amount: 5000, type: "income" }),
      ],
      2
    );
    expect(result.map((r) => r.id)).toEqual(["c", "b"]);
  });

  it("links recurring occurrences to their rule", () => {
    const [row] = topExpenses([
      tx({ id: "rule_1", occurrenceId: "rule_1:2026-03-15", sourceTransactionId: "rule_1" }),
    ]);
    expect(row.id).toBe("rule_1:2026-03-15");
    expect(row.transactionId).toBe("rule_1");
  });

  it("marks plan contributions as not openable", () => {
    const [row] = topExpenses([tx({ categoryId: ACCUMULATION_CATEGORY_ID })]);
    expect(row.transactionId).toBeNull();
  });
});

describe("percentChange / savingsRate", () => {
  it("computes relative change against the absolute previous value", () => {
    expect(percentChange(110, 100)).toBeCloseTo(10);
    expect(percentChange(-50, -100)).toBeCloseTo(50);
    expect(percentChange(10, 0)).toBeNull();
  });

  it("computes the savings rate only with income", () => {
    expect(savingsRate(2000, 1500)).toBe(25);
    expect(savingsRate(1000, 1500)).toBe(-50);
    expect(savingsRate(0, 100)).toBeNull();
  });
});

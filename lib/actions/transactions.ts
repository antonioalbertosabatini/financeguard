import { UNCATEGORIZED_CATEGORY_ID } from "@/lib/constants";
import { getAccounts } from "@/lib/db/accounts";
import { getAccumulationPlans } from "@/lib/db/accumulation-plans";
import { getAccountTransfersForYear } from "@/lib/db/account-transfers";
import { getBudgets } from "@/lib/db/budgets";
import { getCategories } from "@/lib/db/categories";
import { getSettings } from "@/lib/db/settings";
import { getStockHoldings } from "@/lib/db/stock-holdings";
import {
  copyRecurringRules,
  createTransaction as dbCreateTransaction,
  deleteTransaction as dbDeleteTransaction,
  getTransactionsForYear,
  listTransactionYears,
  updateTransaction as dbUpdateTransaction,
} from "@/lib/db/transactions";
import type { Category } from "@/lib/schemas/category";
import { getCurrentLanguage } from "@/lib/i18n/runtime";
import { mapLocale } from "@/lib/i18n/config";
import { translate } from "@/lib/i18n/translate";
import {
  createTransactionSchemas,
  type ExpandedTransaction,
  type TransactionFilters,
  type TransactionInput,
} from "@/lib/schemas/transaction";
import {
  calculateAccountBalance,
  calculateTotalBalance,
  filterByMonth,
  sumByType,
  sumExpensesByCategory,
  sumByMonth,
} from "@/lib/utils/balance";
import { currentYear, todayISO } from "@/lib/utils/dates";
import {
  compareMonths,
  cumulativeExpensesByDay,
  dateParts,
  previousMonth,
  topExpenses,
  type DateParts,
} from "@/lib/utils/report";
import {
  accumulationCategory,
  contributionYears,
  contributionsForYear,
  postedContributionsForYear,
  sumAccumulation,
  toSyntheticExpenses,
  uncategorizedCategory,
  type AccumulationContribution,
} from "@/lib/utils/accumulation";
import {
  postedPurchasesForYear,
  purchaseYears,
  purchasesForYear,
  stockCategory,
  toStockSyntheticExpenses,
} from "@/lib/utils/stocks";
import {
  expandRecurrences,
  filterExpandedTransactions,
  filterOccurrencesForListView,
  filterRawTransactions,
} from "@/lib/utils/recurrence";
import { normalizeTag } from "@/lib/utils/tags";

function mapCategoryExpenses(
  categories: Category[],
  amounts: Record<string, number>,
  sort = false
) {
  const categoryMap = Object.fromEntries(
    reportCategories(categories).map((c) => [c.id, c])
  );
  const items = Object.entries(amounts).map(([categoryId, amount]) => ({
    categoryId,
    name: categoryMap[categoryId]?.name ?? categoryId,
    color: categoryMap[categoryId]?.color ?? "#888",
    icon: categoryMap[categoryId]?.icon,
    amount,
  }));
  return sort ? items.sort((a, b) => b.amount - a.amount) : items;
}

/** User categories plus the system ones (plans, stocks, uncategorized). */
function reportCategories(categories: Category[]) {
  return [
    ...categories,
    accumulationCategory(accumulationCategoryName()),
    stockCategory(stockCategoryName()),
    uncategorizedCategory(uncategorizedCategoryName()),
  ];
}

function accumulationCategoryName() {
  return translate(getCurrentLanguage(), "plans.categoryName");
}

function uncategorizedCategoryName() {
  return translate(getCurrentLanguage(), "transactions.uncategorized");
}

function stockCategoryName() {
  return translate(getCurrentLanguage(), "plans.stocksCategoryName");
}

function withInvestmentExpenses(
  expanded: ExpandedTransaction[],
  contributions: AccumulationContribution[],
  purchases: AccumulationContribution[]
) {
  return [
    ...expanded,
    ...toSyntheticExpenses(contributions),
    ...toStockSyntheticExpenses(purchases),
  ];
}

async function postedInvestments(year: number, asOfISO?: string) {
  const [plans, holdings] = await Promise.all([
    getAccumulationPlans(),
    getStockHoldings(),
  ]);
  return {
    contributions: postedContributionsForYear(plans, year, asOfISO),
    purchases: postedPurchasesForYear(holdings, year, asOfISO),
  };
}

async function yearInvestments(year: number) {
  const [plans, holdings] = await Promise.all([
    getAccumulationPlans(),
    getStockHoldings(),
  ]);
  return {
    contributions: contributionsForYear(plans, year),
    purchases: purchasesForYear(holdings, year),
  };
}

async function expandedForYear(year: number, asOfISO?: string) {
  const raw = await getTransactionsForYear(year);
  let expanded = expandRecurrences(raw, year);
  if (asOfISO) expanded = expanded.filter((tx) => tx.date <= asOfISO);
  return expanded;
}

export async function getAvailableYears() {
  const [years, plans, holdings] = await Promise.all([
    listTransactionYears(),
    getAccumulationPlans(),
    getStockHoldings(),
  ]);
  const extraYears = [
    ...contributionYears(plans),
    ...purchaseYears(holdings),
  ];
  for (const year of extraYears) {
    if (!years.includes(year)) years.push(year);
  }
  const now = currentYear();
  if (!years.includes(now)) years.unshift(now);
  return [...new Set(years)].sort((a, b) => b - a);
}

export async function getTransactions(year: number, filters?: TransactionFilters) {
  const raw = await getTransactionsForYear(year);
  const filtered = filterRawTransactions(raw, filters);
  return filtered.sort((a, b) => b.date.localeCompare(a.date));
}

export async function getExpandedTransactions(
  year: number,
  filters?: TransactionFilters
) {
  const raw = await getTransactionsForYear(year);
  const expanded = expandRecurrences(raw, year);
  return filterExpandedTransactions(expanded, filters);
}

export async function getTransactionsForListView(year: number) {
  const raw = await getTransactionsForYear(year);
  const transactions = [...raw].sort((a, b) => b.date.localeCompare(a.date));
  const expanded = expandRecurrences(raw, year);
  const occurrences = filterOccurrencesForListView(
    expanded.filter((tx) => tx.isOccurrence),
    year
  );
  return { transactions, occurrences };
}

export async function loadTransactionFormDeps(year: number) {
  const [accounts, categories, availableTags] = await Promise.all([
    getAccounts(),
    getCategories(),
    getAvailableTags(year, ["income", "expense"]),
  ]);
  return { accounts, categories, availableTags };
}

export async function createTransaction(data: TransactionInput) {
  const { transactionInputSchema } = createTransactionSchemas((key, params) =>
    translate(getCurrentLanguage(), key, params)
  );
  const parsed = transactionInputSchema.parse(data);
  return dbCreateTransaction(parsed);
}

export async function updateTransaction(
  id: string,
  year: number,
  data: TransactionInput
) {
  const { transactionInputSchema } = createTransactionSchemas((key, params) =>
    translate(getCurrentLanguage(), key, params)
  );
  const parsed = transactionInputSchema.parse(data);
  return dbUpdateTransaction(id, year, parsed);
}

export async function deleteTransaction(id: string, year: number) {
  await dbDeleteTransaction(id, year);
}

export async function copyRecurringFromPreviousYear(toYear: number) {
  return copyRecurringRules(toYear - 1, toYear);
}

const DASHBOARD_RECENT_LIMIT = 5;
const DASHBOARD_BUDGET_LIMIT = 3;
/** Share of the monthly limit from which a budget is shown as "at risk". */
const BUDGET_AT_RISK_RATIO = 0.8;

export async function getDashboardData(year: number) {
  const [accounts, categories, settings, transfers, expanded, posted] =
    await Promise.all([
      getAccounts(),
      getCategories(),
      getSettings(),
      getAccountTransfersForYear(year),
      expandedForYear(year),
      postedInvestments(year),
    ]);

  const now = new Date();
  const monthPrefix = `${year}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const reportTxs = withInvestmentExpenses(
    expanded,
    posted.contributions,
    posted.purchases
  );
  const monthTxs = reportTxs.filter((tx) => tx.date.startsWith(monthPrefix));
  const accountDebits = [...posted.contributions, ...posted.purchases];
  const liquidBalance = calculateTotalBalance(
    accounts,
    expanded,
    transfers,
    accountDebits
  );
  const inAccumulation = sumAccumulation(posted.contributions);
  const inStocks = sumAccumulation(posted.purchases);

  // Latest posted movements (recurring occurrences included, future ones excluded).
  const today = todayISO();
  const categoryById = new Map(categories.map((c) => [c.id, c]));
  const recentTransactions = expanded
    .filter((tx) => tx.date <= today)
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, DASHBOARD_RECENT_LIMIT)
    .map((tx) => {
      const category = tx.categoryId ? categoryById.get(tx.categoryId) : undefined;
      return {
        id: tx.occurrenceId,
        transactionId: tx.id,
        type: tx.type,
        amount: tx.amount,
        date: tx.date,
        notes: tx.notes ?? "",
        categoryName: category?.name,
        categoryColor: category?.color,
        categoryIcon: category?.icon,
      };
    });

  // Budgets of the current month that are close to (>= 80%) or over the limit.
  const currentMonthNumber = now.getMonth() + 1;
  const budgetProgress =
    year === now.getFullYear()
      ? (await getBudgetProgress(year, currentMonthNumber)).items
      : [];
  const budgetsAtRisk = budgetProgress
    .map((b) => ({
      id: b.id,
      name: b.name,
      icon: b.icon,
      color: b.categoryColor,
      spent: b.spent,
      limit: b.monthlyLimit,
      ratio: b.monthlyLimit > 0 ? b.spent / b.monthlyLimit : 0,
    }))
    .filter((b) => b.ratio >= BUDGET_AT_RISK_RATIO)
    .sort((a, b) => b.ratio - a.ratio)
    .slice(0, DASHBOARD_BUDGET_LIMIT);

  return {
    settings,
    currentMonth: currentMonthNumber,
    accountsCount: accounts.length,
    recentTransactions,
    budgetsAtRisk,
    budgetsCount: budgetProgress.length,
    totalBalance: liquidBalance + inAccumulation + inStocks,
    availableBalance: liquidBalance,
    inAccumulation,
    inStocks,
    monthlyIncome: sumByType(monthTxs, "income"),
    monthlyExpense: sumByType(monthTxs, "expense"),
    expensesByCategory: mapCategoryExpenses(
      categories,
      sumExpensesByCategory(reportTxs)
    ),
    monthlyTrend: sumByMonth(reportTxs, year),
  };
}

export async function getAvailableTags(
  year?: number,
  types: Array<"income" | "expense"> = ["expense"]
) {
  const years =
    year !== undefined
      ? [year]
      : await listTransactionYears().then((ys) =>
          ys.length > 0 ? ys : [currentYear()]
        );

  const allowed = new Set(types);
  const tags = new Set<string>();
  for (const y of years) {
    for (const tx of await getTransactionsForYear(y)) {
      if (!allowed.has(tx.type as "income" | "expense")) continue;
      for (const tag of tx.tags) {
        const normalized = normalizeTag(tag);
        if (normalized) tags.add(normalized);
      }
    }
  }

  return Array.from(tags).sort((a, b) =>
    a.localeCompare(b, mapLocale(getCurrentLanguage()), { sensitivity: "base" })
  );
}

/** Today's date as parts, to tell past, current and future periods apart. */
function todayParts(): DateParts {
  return dateParts(todayISO());
}

/**
 * Expanded transactions of a year (future-dated entries included, e.g. a rent
 * already entered for later) plus posted plan/stock contributions.
 */
async function reportTransactions(year: number) {
  const [expanded, posted] = await Promise.all([
    expandedForYear(year),
    postedInvestments(year),
  ]);
  return withInvestmentExpenses(expanded, posted.contributions, posted.purchases);
}

function summarize(categories: Category[], txs: ExpandedTransaction[]) {
  const income = sumByType(txs, "income");
  const expense = sumByType(txs, "expense");
  return {
    income,
    expense,
    net: income - expense,
    expensesByCategory: mapCategoryExpenses(
      categories,
      sumExpensesByCategory(txs),
      true
    ),
  };
}

/**
 * Report of one month, compared with the whole previous month. Like the rest
 * of the reports it counts every entry of the month, future-dated ones too.
 */
export async function getMonthlyReport(year: number, month: number) {
  const today = todayParts();
  const period = { year, month };
  const order = compareMonths(period, today);
  const prev = previousMonth(period);
  /**
   * Last day already lived in this month: today for the current month, 0 for
   * a future month, null for a past one. Splits spent from scheduled.
   */
  const todayDay = order === 0 ? today.day : order > 0 ? 0 : null;

  const [categories, settings, txs, prevYearTxs] = await Promise.all([
    getCategories(),
    getSettings(),
    reportTransactions(year),
    prev.year === year ? null : reportTransactions(prev.year),
  ]);

  const monthTxs = filterByMonth(txs, year, month);
  const prevMonthTxs = filterByMonth(prevYearTxs ?? txs, prev.year, prev.month);

  const allCategories = reportCategories(categories);
  const categoryMap = new Map(allCategories.map((c) => [c.id, c]));

  return {
    settings,
    year,
    month,
    isCurrent: order === 0,
    todayDay,
    ...summarize(categories, monthTxs),
    previous: { ...prev, ...summarize(categories, prevMonthTxs) },
    cumulative: {
      current: cumulativeExpensesByDay(monthTxs, year, month),
      previous: cumulativeExpensesByDay(prevMonthTxs, prev.year, prev.month),
    },
    topExpenses: topExpenses(monthTxs, 5).map((item) => {
      const category = categoryMap.get(item.categoryId ?? UNCATEGORIZED_CATEGORY_ID);
      return {
        ...item,
        categoryName: category?.name ?? "",
        categoryColor: category?.color,
        categoryIcon: category?.icon,
      };
    }),
  };
}

/**
 * Report of one year, compared with the whole previous year. Future-dated
 * entries are counted, as in the monthly report.
 */
export async function getAnnualReport(year: number) {
  const today = todayParts();

  const [categories, settings, txs, prevTxs] = await Promise.all([
    getCategories(),
    getSettings(),
    reportTransactions(year),
    reportTransactions(year - 1),
  ]);

  return {
    settings,
    year,
    isCurrent: year === today.year,
    isFuture: year > today.year,
    ...summarize(categories, txs),
    monthlyTrend: sumByMonth(txs, year),
    previous: { year: year - 1, ...summarize(categories, prevTxs) },
  };
}

export async function getAccountsWithBalances(year: number) {
  const [accounts, expanded, transfers, posted] = await Promise.all([
    getAccounts(),
    expandedForYear(year),
    getAccountTransfersForYear(year),
    yearInvestments(year),
  ]);
  const accountDebits = [...posted.contributions, ...posted.purchases];

  return accounts.map((account) => ({
    ...account,
    balance: calculateAccountBalance(account, expanded, transfers, accountDebits),
  }));
}

export async function getAccountsWithBalancesAsOf(year: number, asOfISO: string) {
  const [accounts, expanded, transfers, posted] = await Promise.all([
    getAccounts(),
    expandedForYear(year, asOfISO),
    getAccountTransfersForYear(year).then((items) =>
      items.filter((tr) => tr.date <= asOfISO)
    ),
    postedInvestments(year, asOfISO),
  ]);
  const accountDebits = [...posted.contributions, ...posted.purchases];

  return accounts.map((account) => ({
    ...account,
    balance: calculateAccountBalance(account, expanded, transfers, accountDebits),
  }));
}

export async function getAccountsAnalysisSummary(year: number, asOfISO: string) {
  const [accounts, expandedAll, transfersAll, yearPosted] = await Promise.all([
    getAccounts(),
    expandedForYear(year),
    getAccountTransfersForYear(year),
    yearInvestments(year),
  ]);

  const expandedAsOf = expandedAll.filter((tx) => tx.date <= asOfISO);
  const transfersAsOf = transfersAll.filter((tr) => tr.date <= asOfISO);
  const yearDebits = [...yearPosted.contributions, ...yearPosted.purchases];
  const postedAsOfDate = yearDebits.filter((item) => item.date <= asOfISO);

  const accountsAsOf = accounts.map((account) => ({
    ...account,
    balance: calculateAccountBalance(
      account,
      expandedAsOf,
      transfersAsOf,
      postedAsOfDate
    ),
  }));

  const accountsAll = accounts.map((account) => ({
    ...account,
    balance: calculateAccountBalance(
      account,
      expandedAll,
      transfersAll,
      yearDebits
    ),
  }));

  return {
    accountsAsOf,
    accountsAll,
    totalAsOf: calculateTotalBalance(
      accounts,
      expandedAsOf,
      transfersAsOf,
      postedAsOfDate
    ),
    totalAll: calculateTotalBalance(
      accounts,
      expandedAll,
      transfersAll,
      yearDebits
    ),
    asOfISO,
  };
}

export async function getBudgetProgress(year: number, month: number) {
  const [budgets, categories, settings, expanded] = await Promise.all([
    getBudgets(),
    getCategories(),
    getSettings(),
    expandedForYear(year),
  ]);

  const monthTxs = filterByMonth(expanded, year, month);
  const expenseTxs = monthTxs.filter((tx) => tx.type === "expense");
  const categoryMap = Object.fromEntries(categories.map((c) => [c.id, c]));
  const availableTags = await getAvailableTags(year);

  return {
    settings,
    availableTags,
    items: budgets.map((budget) => {
      const matchingExpenses = expenseTxs.filter((tx) => {
        if (budget.categoryId && tx.categoryId !== budget.categoryId) return false;
        if (
          budget.tag &&
          !tx.tags.some((tag) => normalizeTag(tag) === budget.tag)
        ) {
          return false;
        }
        return true;
      });
      const category = budget.categoryId
        ? categoryMap[budget.categoryId]
        : undefined;

      return {
        ...budget,
        categoryName: category?.name,
        categoryColor: category?.color ?? "#888",
        categoryIcon: category?.icon,
        spent: matchingExpenses.reduce((sum, tx) => sum + tx.amount, 0),
        expenses: matchingExpenses.map((tx) => {
          const txCategory = tx.categoryId ? categoryMap[tx.categoryId] : undefined;
          return {
            id: tx.occurrenceId,
            amount: tx.amount,
            tags: tx.tags,
            categoryId: tx.categoryId,
            categoryName: txCategory?.name ?? tx.categoryId ?? "—",
            categoryColor: txCategory?.color ?? "#888",
            categoryIcon: txCategory?.icon,
            date: tx.date,
            notes: tx.notes ?? "",
          };
        }),
      };
    }),
  };
}

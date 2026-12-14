"use client";

import type { ReactNode } from "react";
import { Percent, TrendingDown, TrendingUp, Wallet } from "lucide-react";
import { Amount } from "@/components/common/amount";
import { StatTile } from "@/components/common/stat-tile";
import { DeltaBadge } from "@/components/reports/delta-badge";
import type { PeriodTotals } from "@/components/reports/types";
import { percentChange, savingsRate } from "@/lib/utils/report";
import { useI18n } from "@/providers/i18n-provider";

interface ReportKpisProps {
  current: PeriodTotals;
  previous: PeriodTotals;
  /** "vs novembre", "vs 14 nov", "vs 2025, stesso periodo"… */
  vsLabel: string;
  currency: string;
}

/** Income, expenses, net savings and savings rate, each with its change. */
export function ReportKpis({ current, previous, vsLabel, currency }: ReportKpisProps) {
  const { t } = useI18n();
  const rate = savingsRate(current.income, current.expense);
  const prevRate = savingsRate(previous.income, previous.expense);

  const hint = (badge: ReactNode) => (
    <span className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 font-normal">
      {badge}
      <span>{vsLabel}</span>
    </span>
  );

  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <StatTile
        label={t("reports.income")}
        icon={TrendingUp}
        tone="success"
        value={<Amount cents={current.income} currency={currency} animated />}
        hint={hint(
          <DeltaBadge change={percentChange(current.income, previous.income)} goodWhenUp />
        )}
      />
      <StatTile
        label={t("reports.expense")}
        icon={TrendingDown}
        tone="danger"
        value={<Amount cents={current.expense} currency={currency} animated />}
        hint={hint(
          <DeltaBadge
            change={percentChange(current.expense, previous.expense)}
            goodWhenUp={false}
          />
        )}
      />
      <StatTile
        label={t("reports.net")}
        icon={Wallet}
        tone="primary"
        value={<Amount cents={current.net} currency={currency} animated />}
        hint={hint(<DeltaBadge change={percentChange(current.net, previous.net)} goodWhenUp />)}
      />
      <StatTile
        label={t("reports.savingsRate")}
        icon={Percent}
        tone="neutral"
        value={rate === null ? "—" : `${rate}%`}
        hint={hint(
          <DeltaBadge
            change={rate === null || prevRate === null ? null : rate - prevRate}
            goodWhenUp
            unit="pt"
          />
        )}
      />
    </div>
  );
}

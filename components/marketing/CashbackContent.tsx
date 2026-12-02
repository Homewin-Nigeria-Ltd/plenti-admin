"use client";

import * as React from "react";
import { useMarketingStore } from "@/store/useMarketingStore";
import { compactNaira, formatCurrency } from "@/lib/format";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { Check, Pencil } from "lucide-react";
import { currentMonthLabel } from "./marketingView";
import { EditCashbackModal } from "./EditCashbackModal";
import { Button } from "@/components/ui/button";
import type { CashbackRule } from "@/types/MarketingTypes";

export default function CashbackContent() {
  const {
    cashbackRules,
    cashbackKpis,
    loadingCashback,
    fetchCashbackRules,
    toggleCashbackRule,
  } = useMarketingStore();
  const [editRule, setEditRule] = React.useState<CashbackRule | null>(null);

  React.useEffect(() => {
    void fetchCashbackRules();
  }, [fetchCashbackRules]);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi
          label={`Cashback paid · ${cashbackKpis.paid_month || currentMonthLabel()}`}
          value={compactNaira(cashbackKpis.paid)}
          hint={`To ${(cashbackKpis.customers_count ?? 0).toLocaleString()} customers`}
        />
        <Kpi
          label="Unused in wallets"
          value={compactNaira(cashbackKpis.unused)}
          hint={`${formatCurrency(cashbackKpis.expiring_this_month ?? 0)} expires this month`}
          valueClass="text-[#B54708]"
        />
        <Kpi
          label="Spent from wallets"
          value={compactNaira(cashbackKpis.spent)}
          hint={`${cashbackKpis.return_rate_pct ?? 0}% come back to spend it`}
        />
        <Kpi
          label="Monthly budget left"
          value={compactNaira(cashbackKpis.monthly_budget_left)}
          hint="Across all rules"
        />
      </div>

      <div className="overflow-hidden rounded-xl border border-[#EAECF0] bg-white">
        <div className="flex flex-col gap-1 border-b border-[#EAECF0] px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[14px] font-semibold text-[#101828]">Cashback rules</p>
          <p className="text-[12px] text-[#98A2B3]">
            Cashback lands in the customer&apos;s Plenti wallet after delivery
          </p>
        </div>
        {loadingCashback ? (
          <p className="px-4 py-10 text-center text-sm text-[#667085]">
            Loading cashback rules...
          </p>
        ) : cashbackRules.length === 0 ? (
          <p className="px-4 py-10 text-center text-sm text-[#667085]">
            No cashback rules yet.
          </p>
        ) : (
          <ul>
            {cashbackRules.map((rule) => {
              const cap = rule.max_cap ?? rule.max_cashback_amount ?? 0;
              const min = rule.min_order_amount ?? rule.min_spend ?? 0;
              const paid = rule.paid_this_month ?? 0;
              const budget = rule.monthly_budget ?? 0;
              const usedPct =
                rule.budget_pct != null
                  ? Math.min(100, rule.budget_pct)
                  : budget > 0
                    ? Math.min(100, (paid / budget) * 100)
                    : 0;
              const title = rule.title || rule.name;
              const paused = (rule.status || "").toLowerCase() === "paused" || !rule.is_active;
              return (
                <li
                  key={rule.id}
                  className="flex flex-col gap-3 border-b border-[#EAECF0] px-4 py-4 last:border-0 lg:flex-row lg:items-center"
                >
                  <div className="flex min-w-0 flex-1 items-start gap-3">
                    <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-[#ECFDF3]">
                      <Check className="size-3.5 text-[#027A48]" strokeWidth={2.5} />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[14px] font-semibold text-[#101828]">{title}</p>
                      <p className="mt-0.5 text-[12px] text-[#667085]">
                        {rule.description ||
                          `${min ? `Any order over ${formatCurrency(min)}` : "Any order"}${
                            cap ? ` · up to ${formatCurrency(cap)} back` : ""
                          }`}
                      </p>
                    </div>
                  </div>
                  <div className="w-full max-w-[240px] lg:text-right">
                    <p className="text-[12px] text-[#667085]">Paid this month</p>
                    <p className="text-[14px] font-semibold text-[#101828]">
                      {formatCurrency(paid)}
                    </p>
                  </div>
                  <div className="w-full max-w-[220px]">
                    {budget > 0 ? (
                      <>
                        <div className="h-1.5 overflow-hidden rounded-full bg-[#F2F4F7]">
                          <div
                            className="h-full rounded-full bg-primary"
                            style={{ width: `${usedPct}%` }}
                          />
                        </div>
                        <p className="mt-1 text-[11px] text-[#98A2B3]">
                          {rule.budget_label ||
                            `${formatCurrency(paid)} of ${formatCurrency(budget)}`}
                        </p>
                      </>
                    ) : (
                      <p className="text-[11px] text-[#98A2B3]">
                        {rule.budget_label || "No monthly cap"}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2 lg:w-[150px] lg:justify-end">
                    <Button
                      type="button"
                      variant="ghost"
                      className="h-8 w-8 p-0 text-[#98A2B3]"
                      onClick={() => setEditRule(rule)}
                      aria-label="Edit cashback rule"
                    >
                      <Pencil className="size-4" />
                    </Button>
                    <span
                      className={cn(
                        "text-[12px] font-medium",
                        paused ? "text-[#667085]" : "text-[#027A48]",
                      )}
                    >
                      {paused ? "Paused" : "Active"}
                    </span>
                    <Switch
                      checked={rule.is_active}
                      onCheckedChange={(checked) =>
                        toggleCashbackRule(rule.id, checked)
                      }
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <EditCashbackModal
        isOpen={editRule != null}
        rule={editRule}
        onClose={() => setEditRule(null)}
      />
    </div>
  );
}

function Kpi({
  label,
  value,
  hint,
  valueClass,
}: {
  label: string;
  value: string;
  hint: string;
  valueClass?: string;
}) {
  return (
    <div className="rounded-xl border border-[#EAECF0] bg-white p-4">
      <p className="text-[12px] text-[#667085]">{label}</p>
      <p className={cn("mt-1 text-[22px] font-semibold text-[#101828]", valueClass)}>
        {value}
      </p>
      <p className="mt-1 text-[12px] text-[#98A2B3]">{hint}</p>
    </div>
  );
}
